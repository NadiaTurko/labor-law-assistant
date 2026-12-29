import { describe, expect, it, vi } from "vitest";
import { batchByChars } from "../src/lib/search/embed-chunks";
import { embed } from "../src/lib/search/voyage";

const ok = (vectors: number[][]) =>
  Response.json({
    // Навмисно у зворотному порядку: покладатися можна лише на index.
    data: vectors.map((embedding, index) => ({ index, embedding })).reverse(),
    usage: { total_tokens: 7 },
  });

const options = { inputType: "document" as const, apiKey: "test", sleep: async () => {} };

describe("embed", () => {
  it("повертає вектори в порядку вхідних текстів", async () => {
    const result = await embed(["а", "б"], { ...options, fetch: async () => ok([[1], [2]]) });
    expect(result).toEqual({ embeddings: [[1], [2]], tokens: 7 });
  });

  it("чекає й повторює після 429", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response("", { status: 429 })).mockResolvedValueOnce(ok([[1]]));
    const sleep = vi.fn(async () => {});
    await embed(["а"], { ...options, fetch, sleep });
    expect(sleep).toHaveBeenCalledExactlyOnceWith(60_000);
  });

  it("не повторює запит із неправильним ключем", async () => {
    const fetch = vi.fn(async () => new Response("invalid key", { status: 401 }));
    await expect(embed(["а"], { ...options, fetch })).rejects.toThrow("401");
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("помічає, що векторів менше, ніж текстів", async () => {
    await expect(embed(["а", "б"], { ...options, fetch: async () => ok([[1]]) })).rejects.toThrow("замість 2");
  });
});

describe("batchByChars", () => {
  it("тримається ліміту й нічого не губить", () => {
    expect(batchByChars([4, 4, 4, 20, 1], (n) => n, 10)).toEqual([[4, 4], [4], [20], [1]]);
    expect(batchByChars([], () => 1)).toEqual([]);
  });
});
