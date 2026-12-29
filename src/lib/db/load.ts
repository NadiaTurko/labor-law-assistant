import type { Client } from "pg";
import type { LawChunk } from "../laws/chunk";
import { lawUrl, type LawSource } from "../laws/registry";
import { transaction } from "./client";

export interface LoadResult {
  added: number;
  closed: number;
  unchanged: number;
}

const chunkId = (unitKey: string, partIndex: number) => `${unitKey}#${partIndex}`;

/**
 * Завантажує редакцію закону. Незмінені фрагменти не чіпає (їхні embeddings лишаються),
 * змінені та зниклі закриває датою нової редакції.
 */
export function loadLaw(
  db: Client,
  law: LawSource,
  revisionDate: string,
  chunks: LawChunk[],
): Promise<LoadResult> {
  return transaction(db, async () => {
    const { rows: existing } = await db.query<{ revision_date: string }>(
      "select revision_date::text from laws where slug = $1 for update",
      [law.slug],
    );
    if (existing[0] && existing[0].revision_date > revisionDate) {
      throw new Error(`У базі вже новіша редакція (${existing[0].revision_date}), ніж ${revisionDate}.`);
    }

    const { rows: lawRows } = await db.query<{ id: string }>(
      `insert into laws (slug, number, title, source_url, revision_date)
       values ($1, $2, $3, $4, $5)
       on conflict (slug) do update set
         number = excluded.number, title = excluded.title, source_url = excluded.source_url,
         revision_date = excluded.revision_date, updated_at = now()
       returning id`,
      [law.slug, law.number, law.title, lawUrl(law), revisionDate],
    );
    const lawId = lawRows[0].id;

    const { rows: current } = await db.query<{
      id: string;
      unit_key: string;
      part_index: number;
      content_hash: string;
    }>("select id, unit_key, part_index, content_hash from chunks where law_id = $1 and valid_to is null", [lawId]);

    const incoming = new Map(chunks.map((chunk) => [chunkId(chunk.unitKey, chunk.partIndex), chunk]));
    const kept = new Set<string>();
    const outdated: string[] = [];
    for (const row of current) {
      const key = chunkId(row.unit_key, row.part_index);
      if (incoming.get(key)?.contentHash === row.content_hash) kept.add(key);
      else outdated.push(row.id);
    }

    await db.query("update chunks set valid_to = $1 where id = any($2::bigint[])", [revisionDate, outdated]);

    const added = chunks.filter((chunk) => !kept.has(chunkId(chunk.unitKey, chunk.partIndex)));
    for (const chunk of added) {
      await db.query(
        `insert into chunks
           (law_id, kind, unit_key, part_index, label, title, chapter, anchor, content, notes, content_hash, valid_from)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          lawId, chunk.kind, chunk.unitKey, chunk.partIndex, chunk.label, chunk.title,
          chunk.chapter, chunk.anchor, chunk.content, chunk.notes, chunk.contentHash, revisionDate,
        ],
      );
    }

    return { added: added.length, closed: outdated.length, unchanged: kept.size };
  });
}
