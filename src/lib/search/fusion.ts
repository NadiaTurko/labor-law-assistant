import type { SearchHit } from "./hit";

/** Стандартне значення: згладжує різницю між першими місцями. */
const K = 60;

/**
 * Reciprocal Rank Fusion: складає місця, а не оцінки, бо косинусну подібність
 * і вагу слів не можна порівнювати напряму.
 */
export function fuse(lists: SearchHit[][], limit: number): SearchHit[] {
  const scores = new Map<string, { hit: SearchHit; score: number }>();
  for (const list of lists) {
    list.forEach((hit, position) => {
      const entry = scores.get(hit.chunkId) ?? { hit, score: 0 };
      entry.score += 1 / (K + position + 1);
      scores.set(hit.chunkId, entry);
    });
  }
  return [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.hit);
}
