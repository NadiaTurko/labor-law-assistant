import type { Queryable } from "../db/client";
import type { SearchHit } from "../search/hit";
import type { Answer, Usage } from "./answer";

interface LogEntry {
  question: string;
  /** Питання, за яким справді шукали, якщо воно відрізняється. */
  standalone: string | null;
  hits: SearchHit[];
  answer: Answer;
  usage: Usage;
  latencyMs: number;
}

/** Повертає ідентифікатор, за яким людина зможе оцінити відповідь. */
export async function logQuery(db: Queryable, entry: LogEntry): Promise<string> {
  const { question, standalone, hits, answer, usage, latencyMs } = entry;
  const { rows } = await db.query<{ public_id: string }>(
    `insert into query_logs
       (question, standalone_question, chunk_ids, answer, refused, model, input_tokens, output_tokens, cost_usd, latency_ms)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     returning public_id`,
    [
      question, standalone, hits.map((hit) => hit.chunkId),
      answer.refused ? null : answer.segments.map((s) => s.text).join(""), answer.refused,
      usage.model, usage.inputTokens, usage.outputTokens, usage.costUsd, Math.round(latencyMs),
    ],
  );
  return rows[0].public_id;
}

/** false, якщо такої відповіді немає. */
export async function rateAnswer(db: Queryable, id: string, helpful: boolean): Promise<boolean> {
  const { rowCount } = await db.query("update query_logs set helpful = $2 where public_id = $1", [id, helpful]);
  return rowCount === 1;
}
