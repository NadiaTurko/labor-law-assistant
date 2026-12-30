import { describe, expect, it } from "vitest";
import { median, p95, questionRecall, recall, reciprocalRank } from "../src/lib/eval/metrics";
import { loadPublicQuestions, loadQuestions } from "../src/lib/eval/questions";
import { timed } from "../src/lib/eval/timing";
import { VoyageError } from "../src/lib/search/voyage";

describe("метрики", () => {
  it("recall рахує частку знайдених статей", () => {
    expect(recall(["60-1", "60-2"], ["60-2", "5"])).toBe(0.5);
    expect(recall(["75"], [])).toBe(0);
  });

  it("статті закону про воєнний стан досить, але її відсутність не є промахом", () => {
    const question = { articles: ["73"], wartimeArticle: "martial-law:6" };
    expect(questionRecall(question, ["73"])).toBe(1);
    expect(questionRecall(question, ["martial-law:6"])).toBe(1);
    expect(questionRecall(question, ["67"])).toBe(0);
  });

  it("reciprocalRank залежить від місця першої потрібної статті", () => {
    expect(reciprocalRank(["75"], ["75", "76"])).toBe(1);
    expect(reciprocalRank(["75"], ["1", "2", "75", "75"])).toBeCloseTo(1 / 3);
    expect(reciprocalRank(["75"], ["1"])).toBe(0);
  });

  it("медіана та p95 не залежать від порядку", () => {
    expect(median([30, 10, 20])).toBe(20);
    expect(median([40, 10, 20, 30])).toBe(25);
    expect(p95(Array.from({ length: 20 }, (_, i) => 20 - i))).toBe(19);
    expect(p95([7])).toBe(7);
  });
});

it.each([["власні", loadQuestions], ["публічні", loadPublicQuestions]])("набір питань узгоджений: %s", async (_, load) => {
  const questions = await load();
  expect(new Set(questions.map((q) => q.question)).size).toBe(questions.length);
  for (const q of questions) {
    expect(q.articles.length > 0, `питання ${q.id}`).toBe(q.type !== "refusal");
    expect(Boolean(q.evidence), `питання ${q.id}`).toBe(q.type !== "refusal");
  }
});

describe("timed", () => {
  it("не рахує очікування через ліміт", async () => {
    const waits: number[] = [];
    let calls = 0;
    const { value, ms } = await timed(
      async () => {
        if (++calls === 1) {
          await new Promise((resolve) => setTimeout(resolve, 80));
          throw new VoyageError(429, "");
        }
        return "ок";
      },
      { sleep: async (wait) => void waits.push(wait) },
    );
    expect(value).toBe("ок");
    expect(waits).toEqual([60_000]);
    expect(ms).toBeLessThan(50);
  });

  it("не повторює інших помилок", async () => {
    await expect(timed(async () => { throw new VoyageError(401, ""); })).rejects.toThrow("401");
  });
});
