import Anthropic from "@anthropic-ai/sdk";
import { addUsage, answerQuestion } from "@/lib/chat/answer";
import { parseHistory, toStandalone } from "@/lib/chat/follow-up";
import { refuseOverLimit, visitorKey } from "@/lib/chat/guard";
import { MAX_QUESTION_LENGTH } from "@/lib/chat/limits";
import { logQuery } from "@/lib/chat/log";
import { getPool } from "@/lib/db/client";
import { searchForChat } from "@/lib/search/vector";
import { embed, VoyageError } from "@/lib/search/voyage";

const failure = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const fields = (body && typeof body === "object" ? body : {}) as { question?: unknown; history?: unknown };
  const question = typeof fields.question === "string" ? fields.question.trim() : "";
  if (!question) return failure(400, "Напишіть питання.");
  if (question.length > MAX_QUESTION_LENGTH) {
    return failure(400, `Питання задовге: можна до ${MAX_QUESTION_LENGTH} символів.`);
  }

  const startedAt = performance.now();
  try {
    const db = getPool();
    // Під час розробки (npm run dev) ліміти лише заважали б.
    if (process.env.NODE_ENV === "production") {
      const refusal = await refuseOverLimit(db, visitorKey(request.headers));
      if (refusal) return failure(429, refusal);
    }

    const client = new Anthropic();
    const standalone = await toStandalone(client, question, parseHistory(fields.history));
    const { embeddings } = await embed([standalone.question], { inputType: "query", maxAttempts: 1 });
    const hits = await searchForChat(db, embeddings[0]);
    const answer = await answerQuestion(client, standalone.question, hits);
    const understoodAs = standalone.question === question ? null : standalone.question;

    // Збій логування не має відбирати в людини готову відповідь. Без id просто не буде кнопок оцінки.
    const id = await logQuery(db, {
      question, standalone: understoodAs, hits, answer,
      usage: addUsage(answer.usage, standalone.usage), latencyMs: performance.now() - startedAt,
    }).catch((error) => {
      console.error("Не вдалося записати лог:", error);
      return null;
    });

    const { refused, partial, segments, sources } = answer;
    return Response.json({ id, understoodAs, refused, partial, segments, sources });
  } catch (error) {
    console.error(error);
    const rateLimited =
      (error instanceof VoyageError && error.status === 429) || error instanceof Anthropic.RateLimitError;
    return rateLimited
      ? failure(429, "Забагато питань за хвилину. Спробуйте трохи згодом.")
      : failure(500, "Не вдалося отримати відповідь. Спробуйте ще раз.");
  }
}
