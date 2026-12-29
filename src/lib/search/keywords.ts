import type { Client } from "pg";

/**
 * Пошук за словами. «all» вимагає всі слова запиту, «any» — хоча б одне.
 * Повертає ключі статей у порядку релевантності.
 */
export async function searchByKeywords(
  db: Client,
  question: string,
  mode: "all" | "any",
  limit = 5,
): Promise<{ unitKey: string }[]> {
  const words = question.toLowerCase().match(/[\p{L}\p{N}'’-]+/gu) ?? [];
  const { rows } = await db.query<{ unitKey: string }>(
    `with query as (
       select string_agg(part::text, $2)::tsquery as terms
       from unnest($1::text[]) as word, plainto_tsquery('simple', word) as part
       where numnode(part) > 0
     )
     select unit_key as "unitKey"
     from chunks, query
     where valid_to is null and search @@ terms
     order by ts_rank_cd(search, terms) desc, id
     limit $3`,
    [words, mode === "all" ? " & " : " | ", limit],
  );
  return rows;
}
