import type { Client } from "pg";
import { EMBEDDING_MODEL, type EmbedResult } from "./voyage";

export interface PendingChunk {
  id: string;
  law_title: string;
  label: string;
  title: string;
  content: string;
}

/** Невеликі пачки (~7 тис. токенів), щоб вкластися і в ліміти безкоштовного акаунта. */
export const MAX_BATCH_CHARS = 20_000;

/** Назва закону й статті допомагає моделі: сам абзац часто не каже, про що він. */
export const embeddingText = (chunk: PendingChunk) =>
  `${chunk.law_title}. ${chunk.label}. ${chunk.title}\n${chunk.content}`;

export const toVector = (embedding: number[]) => `[${embedding.join(",")}]`;

export function batchByChars<T>(items: T[], size: (item: T) => number, maxChars = MAX_BATCH_CHARS): T[][] {
  const batches: T[][] = [];
  let total = 0;
  for (const item of items) {
    const itemSize = size(item);
    if (batches.length === 0 || total + itemSize > maxChars) {
      batches.push([]);
      total = 0;
    }
    batches[batches.length - 1].push(item);
    total += itemSize;
  }
  return batches;
}

/**
 * Рахує вектори для чинних фрагментів, які їх ще не мають або мають від іншої моделі.
 * Кожна пачка зберігається одразу: перерваний запуск можна просто повторити.
 */
export async function embedPendingChunks(
  db: Client,
  embedDocuments: (texts: string[]) => Promise<EmbedResult>,
  onProgress?: (done: number, total: number) => void,
): Promise<{ embedded: number; tokens: number }> {
  const { rows } = await db.query<PendingChunk>(
    `select c.id, l.title as law_title, c.label, c.title, c.content
     from chunks c join laws l on l.id = c.law_id
     where c.valid_to is null and c.embedding_model is distinct from $1
     order by c.id`,
    [EMBEDDING_MODEL],
  );

  let embedded = 0;
  let tokens = 0;
  for (const batch of batchByChars(rows, (chunk) => embeddingText(chunk).length)) {
    const result = await embedDocuments(batch.map(embeddingText));
    await db.query(
      `update chunks set embedding = batch.embedding::vector, embedding_model = $3
       from unnest($1::bigint[], $2::text[]) as batch (id, embedding)
       where chunks.id = batch.id`,
      [batch.map((chunk) => chunk.id), result.embeddings.map(toVector), EMBEDDING_MODEL],
    );
    embedded += batch.length;
    tokens += result.tokens;
    onProgress?.(embedded, rows.length);
  }
  return { embedded, tokens };
}
