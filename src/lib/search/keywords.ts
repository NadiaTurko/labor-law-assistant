import type { Queryable } from "../db/client";
import { HIT_COLUMNS, type SearchHit } from "./hit";

const words = (question: string) => question.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * Найпростіший пошук за точними словами, наша відправна точка для порівняння.
 * «all» вимагає всі слова запиту, «any» — хоча б одне.
 */
export async function searchByExactWords(
  db: Queryable,
  question: string,
  mode: "all" | "any",
  limit = 5,
): Promise<SearchHit[]> {
  const { rows } = await db.query<SearchHit>(
    `with query as (
       select string_agg(part::text, $2)::tsquery as terms
       from unnest($1::text[]) as word, plainto_tsquery('simple', word) as part
       where numnode(part) > 0
     )
     select ${HIT_COLUMNS}
     from chunks c join laws l on l.id = c.law_id, query
     where c.valid_to is null and c.search @@ terms
     order by ts_rank_cd(c.search, terms) desc, c.id
     limit $3`,
    [words(question), mode === "all" ? " & " : " | ", limit],
  );
  return rows;
}

const MAX_STEM = 6;

/**
 * Замість словника відмінків беремо початок слова: «відпустки», «відпустка» й «відпусток»
 * зводяться до «відпус». Слова до трьох літер («чи», «за») відкидаємо, числа лишаємо цілими.
 */
export function toStems(question: string): string[] {
  const terms = words(question)
    .filter((word) => word.length >= 4 || /\d/.test(word))
    .map((word) => (/\d/.test(word) ? word : `${word.slice(0, Math.min(MAX_STEM, word.length - 1))}:*`));
  return [...new Set(terms)];
}

/**
 * Рідкісне слово важить більше за часте (ідея IDF): «лікарняний» каже про питання більше,
 * ніж «роботодавець», який є майже в кожній статті.
 */
export async function searchByStems(db: Queryable, question: string, limit = 5): Promise<SearchHit[]> {
  const { rows } = await db.query<SearchHit>(
    `with terms as (
       select term::tsquery as term from unnest($1::text[]) as term
     ), matches as (
       select chunks.id, terms.term, ts_rank(search, terms.term) as score
       from chunks join terms on search @@ terms.term
       where valid_to is null
     ), weights as (
       select term, ln((select count(*) from chunks where valid_to is null)::float / count(*)) as weight
       from matches group by term
     ), ranked as (
       select id, sum(score * weight) as score from matches join weights using (term) group by id
     )
     select ${HIT_COLUMNS}
     from ranked join chunks c using (id) join laws l on l.id = c.law_id
     order by ranked.score desc, c.id
     limit $2`,
    [toStems(question), limit],
  );
  return rows;
}
