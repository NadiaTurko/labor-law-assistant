import Anthropic from "@anthropic-ai/sdk";
import { answerQuestion } from "@/lib/chat/answer";
import { logQuery } from "@/lib/chat/log";
import { MAX_QUESTION_LENGTH } from "@/lib/chat/limits";
import { getPool } from "@/lib/db/client";
import { searchByVector } from "@/lib/search/vector";
import { embed, VoyageError } from "@/lib/search/voyage";

const failure = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const raw = body && typeof body === "object" && "question" in body ? body.question : null;
  const question = typeof raw === "string" ? raw.trim() : "";
  if (!question) return failure(400, "Напишіть питання.");
  if (question.length > MAX_QUESTION_LENGTH) {
    return failure(400, `Питання задовге: можна до ${MAX_QUESTION_LENGTH} символів.`);
  }

  const startedAt = performance.now();
  try {
    const db = getPool();
    const { embeddings } = await embed([question], { inputType: "query", maxAttempts: 1 });
    const hits = await searchByVector(db, embeddings[0]);
    const answer = await answerQuestion(new Anthropic(), question, hits);

    // Збій логування не має відбирати в людини готову відповідь.
    await logQuery(db, question, hits, answer, performance.now() - startedAt).catch((error) =>
      console.error("Не вдалося записати лог:", error),
    );

    const { refused, segments, sources } = answer;
    return Response.json({ refused, segments, sources });
  } catch (error) {
    console.error(error);
    const rateLimited =
      (error instanceof VoyageError && error.status === 429) || error instanceof Anthropic.RateLimitError;
    return rateLimited
      ? failure(429, "Забагато питань за хвилину. Спробуйте трохи згодом.")
      : failure(500, "Не вдалося отримати відповідь. Спробуйте ще раз.");
  }
}
