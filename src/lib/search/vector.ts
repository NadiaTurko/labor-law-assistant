import type { Queryable } from "../db/client";
import { toVector } from "./embed-chunks";

export interface SearchHit {
  chunkId: string;
  lawTitle: string;
  unitKey: string;
  label: string;
  title: string;
  content: string;
  /** Посилання на місце статті на сайті Ради. */
  url: string;
  /** Косинусна подібність: що ближче до 1, то ближчий зміст. */
  similarity: number;
}

export async function searchByVector(db: Queryable, queryEmbedding: number[], limit = 5): Promise<SearchHit[]> {
  const { rows } = await db.query<SearchHit>(
    `select c.id as "chunkId", l.title as "lawTitle", c.unit_key as "unitKey", c.label, c.title, c.content,
            l.source_url || coalesce('#' || c.anchor, '') as url, m.similarity
     from match_chunks($1::vector, $2) m
     join chunks c on c.id = m.chunk_id
     join laws l on l.id = c.law_id
     order by m.similarity desc`,
    [toVector(queryEmbedding), limit],
  );
  return rows;
}
