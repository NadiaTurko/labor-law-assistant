import type { Queryable } from "../db/client";
import { toVector } from "./embed-chunks";
import { HIT_COLUMNS, type SearchHit } from "./hit";

export interface VectorHit extends SearchHit {
  /** Косинусна подібність: що ближче до 1, то ближчий зміст. */
  similarity: number;
}

export async function searchByVector(db: Queryable, queryEmbedding: number[], limit = 5): Promise<VectorHit[]> {
  const { rows } = await db.query<VectorHit>(
    `select ${HIT_COLUMNS}, m.similarity
     from match_chunks($1::vector, $2) m
     join chunks c on c.id = m.chunk_id
     join laws l on l.id = c.law_id
     order by m.similarity desc`,
    [toVector(queryEmbedding), limit],
  );
  return rows;
}

const WARTIME_LAW = "martial-law";
const WARTIME_CHUNKS = 2;

/**
 * Фрагменти, за якими відповідає чат: п'ять найближчих і ще два найближчі зі статей закону про воєнний стан.
 * Він важливіший за КЗпП, але стаття Кодексу на ту саму тему зазвичай ближча до питання й витісняє його.
 */
export async function searchForChat(db: Queryable, queryEmbedding: number[]): Promise<SearchHit[]> {
  const closest = await searchByVector(db, queryEmbedding);
  const { rows: wartime } = await db.query<SearchHit>(
    `select ${HIT_COLUMNS}
     from chunks c join laws l on l.id = c.law_id
     where l.slug = $2 and c.kind = 'article' and c.valid_to is null and c.embedding is not null
     order by c.embedding <=> $1::vector
     limit $3`,
    [toVector(queryEmbedding), WARTIME_LAW, WARTIME_CHUNKS],
  );
  return [...closest, ...wartime.filter((hit) => !closest.some((other) => other.chunkId === hit.chunkId))];
}
