import { readFile, writeFile } from "node:fs/promises";
import type { SearchMethod } from "../search/methods";
import type { EvalQuestion } from "./questions";
import { median, p95 } from "./metrics";

const PATH = "eval/results.json";

export interface SearchResult {
  measuredAt: string;
  questions: number;
  /** Частка потрібних статей серед перших п'яти. */
  recallAt5: number;
  /** Як часто вже перша стаття правильна. null, якщо замір старіший за цю метрику. */
  hitAt1: number | null;
  mrr: number;
  recallByType: Partial<Record<EvalQuestion["type"], { questions: number; recallAt5: number }>>;
}

/** Мілісекунди. */
export interface Duration {
  median: number;
  p95: number;
}

export interface SpeedResult {
  measuredAt: string;
  questions: number;
  embed: Duration;
  database: Duration;
  /** Вектор питання разом із пошуком у базі. */
  search: Duration;
  /** null, якщо замір запускали без ключа Claude. */
  answer: (Duration & { model: string }) | null;
  total: Duration | null;
}

export interface AnswersResult {
  measuredAt: string;
  model: string;
  answerable: number;
  citedExpected: number;
  wronglyRefused: number;
  unanswerable: number;
  rightlyRefused: number;
  /** Не відмовив, але прямо сказав, що точної відповіді немає. */
  admittedGap?: number;
  meanInputTokens: number;
  meanOutputTokens: number;
  /** null, якщо ціна моделі невідома. */
  meanCostUsd: number | null;
}

/** Recall@5 на уточнювальних питаннях: як є та після відновлення контексту. */
export interface FollowUpsResult {
  measuredAt: string;
  questions: number;
  recallBefore: number;
  recallAfter: number;
}

/** Питання з відкритих консультацій: їх придумали не ми. */
export interface PublicResult {
  measuredAt: string;
  model: string;
  answerable: number;
  /** Скільки разів серед перших п'яти була хоча б одна потрібна стаття. */
  found: number;
  citedExpected: number;
  unanswerable: number;
  rightlyRefused: number;
  admittedGap?: number;
}

/** Останні заміри. Сайт показує саме цей файл, тому його комітимо. */
export interface EvalResults {
  search: Partial<Record<SearchMethod, SearchResult>>;
  speed: SpeedResult | null;
  answers: AnswersResult | null;
  followUps: FollowUpsResult | null;
  publicQuestions?: PublicResult;
}

export const today = () => new Date().toISOString().slice(0, 10);

export const summarize = (values: number[]): Duration => ({
  median: Math.round(median(values)),
  p95: Math.round(p95(values)),
});

export async function saveResults(update: (results: EvalResults) => void) {
  const results: EvalResults = JSON.parse(await readFile(PATH, "utf8"));
  update(results);
  await writeFile(PATH, `${JSON.stringify(results, null, 2)}\n`);
  console.log(`\nЗаписано в ${PATH}. Сторінка /quality покаже ці числа.`);
}
