import type { Queryable } from "../db/client";
import { fuse } from "./fusion";
import { describeChunk, type SearchHit } from "./hit";
import { searchByExactWords, searchByStems } from "./keywords";
import { searchByVector } from "./vector";

export interface SearchContext {
  db: Queryable;
  question: string;
  limit: number;
  embedQuery: (question: string) => Promise<number[]>;
  rerank: (question: string, documents: string[]) => Promise<number[]>;
}

/** Скільки кандидатів дає кожен пошук перед злиттям. */
const FUSION_CANDIDATES = 20;
/** Rerank рахує токени кожного кандидата, тож це компроміс між повнотою та ціною. */
const RERANK_CANDIDATES = 15;

const vector = async ({ db, question, limit, embedQuery }: SearchContext): Promise<SearchHit[]> =>
  searchByVector(db, await embedQuery(question), limit);

const stems = ({ db, question, limit }: SearchContext) => searchByStems(db, question, limit);

const hybrid = async (context: SearchContext) => {
  const wide = { ...context, limit: FUSION_CANDIDATES };
  return fuse(await Promise.all([vector(wide), stems(wide)]), context.limit);
};

const withRerank =
  (search: (context: SearchContext) => Promise<SearchHit[]>) =>
  async (context: SearchContext): Promise<SearchHit[]> => {
    const candidates = await search({ ...context, limit: RERANK_CANDIDATES });
    const order = await context.rerank(context.question, candidates.map(describeChunk));
    return order.slice(0, context.limit).map((index) => candidates[index]);
  };

/** Кожна зміна пошуку — окремий метод, щоб мати для неї окремий замір. */
export const SEARCH_METHODS = {
  "keywords-all": ({ db, question, limit }: SearchContext) => searchByExactWords(db, question, "all", limit),
  "keywords-any": ({ db, question, limit }: SearchContext) => searchByExactWords(db, question, "any", limit),
  "keywords-stem": stems,
  vector,
  hybrid,
  "vector-rerank": withRerank(vector),
  "hybrid-rerank": withRerank(hybrid),
};

export type SearchMethod = keyof typeof SEARCH_METHODS;
export const isSearchMethod = (name: string): name is SearchMethod => Object.hasOwn(SEARCH_METHODS, name);
