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

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** 95% значень не більші за це. */
export const p95 = (values: number[]) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1];
