import { describe, expect, it } from "vitest";
import { chunkUnits, splitParagraphs } from "../src/lib/laws/chunk";
import type { LawUnit } from "../src/lib/laws/parse";

describe("splitParagraphs", () => {
  it("не ділить коротку статтю", () => {
    expect(splitParagraphs(["Перший.", "Другий."])).toEqual(["Перший.\nДругий."]);
  });

  it("повторює вступ переліку, якщо межа припала на перелік", () => {
    expect(splitParagraphs(["Лише у випадках:", "1) скорочення;", "2) прогулу;", "3) крадіжки."], 35)).toEqual([
      "Лише у випадках:\n1) скорочення;",
      "Лише у випадках:\n2) прогулу;",
      "Лише у випадках:\n3) крадіжки.",
    ]);
  });

  it("не повторює вступ після кінця переліку", () => {
    const parts = splitParagraphs(["Випадки:", "1) прогул.", "Окрема норма про інше."], 20);
    expect(parts.at(-1)).toBe("Окрема норма про інше.");
  });

  it("не губить абзац, довший за ліміт", () => {
    expect(splitParagraphs(["а".repeat(50), "б"], 10)).toEqual(["а".repeat(50), "б"]);
  });
});

describe("chunkUnits", () => {
  const unit: LawUnit = {
    kind: "article", key: "40", label: "Стаття 40", title: "Розірвання", chapter: null,
    anchor: "n231", paragraphs: ["Текст."], notes: [],
  };

  it("хеш змінюється разом із текстом, але не з історією змін", () => {
    const [base] = chunkUnits([unit]);
    const [sameText] = chunkUnits([{ ...unit, notes: ["{Стаття 40 із змінами}"] }]);
    const [newText] = chunkUnits([{ ...unit, paragraphs: ["Новий текст."] }]);
    expect(sameText.contentHash).toBe(base.contentHash);
    expect(newText.contentHash).not.toBe(base.contentHash);
  });
});
