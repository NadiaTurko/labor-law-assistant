import { describe, expect, it } from "vitest";
import { recall, reciprocalRank } from "../src/lib/eval/metrics";
import { loadQuestions } from "../src/lib/eval/questions";

describe("метрики", () => {
  it("recall рахує частку знайдених статей", () => {
    expect(recall(["60-1", "60-2"], ["60-2", "5"])).toBe(0.5);
    expect(recall(["75"], [])).toBe(0);
  });

  it("reciprocalRank залежить від місця першої потрібної статті", () => {
    expect(reciprocalRank(["75"], ["75", "76"])).toBe(1);
    expect(reciprocalRank(["75"], ["1", "2", "75", "75"])).toBeCloseTo(1 / 3);
    expect(reciprocalRank(["75"], ["1"])).toBe(0);
  });
});

it("набір питань узгоджений", async () => {
  const questions = await loadQuestions();
  expect(new Set(questions.map((q) => q.question)).size).toBe(questions.length);
  for (const q of questions) {
    expect(q.articles.length > 0, `питання ${q.id}`).toBe(q.type !== "refusal");
    expect(Boolean(q.evidence), `питання ${q.id}`).toBe(q.type !== "refusal");
  }
});
