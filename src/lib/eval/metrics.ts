/** Частка потрібних статей, що потрапили в результати. */
export function recall(expected: string[], found: string[]): number {
  return expected.filter((key) => found.includes(key)).length / expected.length;
}

/** 1 — потрібна стаття перша, 0,5 — друга, 0 — її немає. */
export function reciprocalRank(expected: string[], found: string[]): number {
  const index = found.findIndex((key) => expected.includes(key));
  return index === -1 ? 0 : 1 / (index + 1);
}

export const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
