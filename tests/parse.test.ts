import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractLawPage } from "../src/lib/laws/extract";
import { isAmendmentHistory, parseLaw } from "../src/lib/laws/parse";

const page = extractLawPage(readFileSync("tests/fixtures/kzpp-excerpt.html"));
const { units, removed } = parseLaw(page.paragraphs);
const unit = (key: string) => units.find((candidate) => candidate.key === key)!;

describe("extractLawPage", () => {
  it("читає дату редакції", () => {
    expect(page.revisionDate).toBe("2026-11-04");
  });

  it("відмовляється від сторінки без дати редакції", () => {
    expect(() => extractLawPage(Buffer.from("<title>Вхід</title>"))).toThrow("дату редакції");
  });
});

describe("parseLaw", () => {
  it("ділить закон на статті та пункти прикінцевих положень", () => {
    expect(units.map((u) => u.label)).toEqual([
      "Стаття 5-1",
      "Стаття 34",
      "Стаття 79",
      "Стаття 233",
      "Глава XIX, пункт 1",
      "Глава XIX, пункт 2",
    ]);
  });

  it("зберігає назву, главу та якір статті", () => {
    expect(unit("34")).toMatchObject({
      title: "Тимчасове переведення на іншу роботу в разі простою",
      chapter: "Глава III. ТРУДОВИЙ ДОГОВІР",
      anchor: "n199",
    });
    expect(unit("XIX.2")).toMatchObject({ kind: "provision", title: "ПРИКІНЦЕВІ ПОЛОЖЕННЯ" });
  });

  it("не вважає чинними виключені статті", () => {
    expect(removed).toEqual(["5", "35"]);
  });

  it("відокремлює історію змін від тексту", () => {
    expect(unit("34").paragraphs).toHaveLength(1);
    expect(unit("34").notes[0]).toContain("із змінами");
    expect(unit("XIX.2").notes[0]).toContain("доповнено пунктом 2");
  });

  it("лишає в тексті примітки, що змінюють дію норми", () => {
    expect(unit("79").paragraphs[0]).toMatch(/^\{У період дії воєнного стану не застосовуються.*Невикористана/);
    expect(unit("233").paragraphs[0]).toMatch(/^\{Частину першу статті 233 визнано такою, що не відповідає/);
  });

  it("помічає повтор статті", () => {
    const twice = [{ text: "Стаття 1. А", anchor: null }, { text: "Стаття 1. Б", anchor: null }];
    expect(() => parseLaw(twice)).toThrow("двічі");
  });
});

describe("короткий закон без розділів", () => {
  const law = parseLaw(extractLawPage(readFileSync("tests/fixtures/martial-law-excerpt.html")).paragraphs);

  it("бере статті й прикінцеві положення без номера розділу", () => {
    expect(law.units.map((u) => [u.key, u.label])).toEqual([
      ["9", "Стаття 9"],
      ["12", "Стаття 12"],
      ["final.1", "Прикінцеві положення, пункт 1"],
      ["final.3", "Прикінцеві положення, пункт 3"],
    ]);
    expect(law.units[0].chapter).toBeNull();
  });

  it("лишає в тексті рішення Конституційного Суду й відкидає підпис", () => {
    expect(law.units[1].paragraphs[1]).toMatch(/^\{Припис другого речення.*визнано таким, що не відповідає/);
    expect(law.units.at(-1)!.paragraphs.at(-1)).toMatch(/^частини четвертої статті 13/);
  });
});

describe("isAmendmentHistory", () => {
  it.each([
    ["{Стаття 80 із змінами, внесеними згідно із Законом № 2010-IX від 26.01.2022}", true],
    ["{Абзац четвертий частини першої статті 43-1 виключено на підставі Закону № 2352-IX}", true],
    ["{Стаття 44 в редакції Закону № 107-VI - зміну визнано неконституційною згідно з Рішенням № 10-рп/2008}", true],
    ["{Пункт 1-1 статті 40 втратив чинність на підставі Закону № 92/94-ВР від 12.07.94}", true],
    ["{У період дії воєнного стану не застосовуються норми статті 53 згідно із Законом № 2136-IX}", false],
    ["{Щодо застосування норм статті 43 у період дії воєнного стану див. частину другу статті 5 Закону № 2136-IX}", false],
    ["{Частину третю статті 119 визнано такою, що відповідає Конституції (є конституційною)}", false],
  ])("%s → %s", (text, expected) => {
    expect(isAmendmentHistory(text)).toBe(expected);
  });
});
