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
