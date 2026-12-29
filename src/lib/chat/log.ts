import type { Queryable } from "../db/client";
import type { SearchHit } from "../search/vector";
import type { Answer } from "./answer";

export async function logQuery(db: Queryable, question: string, hits: SearchHit[], answer: Answer, latencyMs: number) {
  const { refused, segments, usage } = answer;
  await db.query(
    `insert into query_logs
       (question, chunk_ids, answer, refused, model, input_tokens, output_tokens, cost_usd, latency_ms)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      question, hits.map((hit) => hit.chunkId), refused ? null : segments.map((s) => s.text).join(""), refused,
      usage.model, usage.inputTokens, usage.outputTokens, usage.costUsd, Math.round(latencyMs),
    ],
  );
}
