/** Частка потрібних статей, що потрапили в результати. */
export function recall(expected: string[], found: string[]): number {
  return expected.filter((key) => found.includes(key)).length / expected.length;
}

/** Як recall, але статті закону про воєнний стан, що сама відповідає на питання, теж досить. */
export const questionRecall = (q: { articles: string[]; wartimeArticle?: string }, found: string[]) =>
  q.wartimeArticle && found.includes(q.wartimeArticle) ? 1 : recall(q.articles, found);

/** Усі статті, кожна з яких є правильним джерелом. */
export const acceptedArticles = (q: { articles: string[]; wartimeArticle?: string }) =>
  q.wartimeArticle ? [...q.articles, q.wartimeArticle] : q.articles;

/** 1 — потрібна стаття перша, 0,5 — друга, 0 — її немає. */
export function reciprocalRank(expected: string[], found: string[]): number {
  const index = found.findIndex((key) => expected.includes(key));
  return index === -1 ? 0 : 1 / (index + 1);
}

export const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** 95% значень не більші за це. */
export const p95 = (values: number[]) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1];
