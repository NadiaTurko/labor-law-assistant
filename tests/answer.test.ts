import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { MARTIAL_LAW_UNTIL, parseAnswer, systemPrompt, toDocument } from "../src/lib/chat/answer";
import type { SearchHit } from "../src/lib/search/hit";

const hit = (unitKey: string, chunkId = unitKey): SearchHit => ({
  chunkId, unitKey, lawSlug: "kzpp", lawTitle: "КЗпП", label: `Стаття ${unitKey}`, title: "Назва",
  content: "Перший абзац.\nДругий абзац.", url: `https://example.test/#${unitKey}`,
});

const text = (value: string, ...documents: number[]) => ({
  type: "text",
  text: value,
  citations: documents.map((document_index) => ({
    type: "content_block_location", cited_text: "Цитата. ", document_index,
    document_title: null, start_block_index: 0, end_block_index: 1, file_id: null,
  })),
});

const message = (content: unknown[], stop_reason = "end_turn") =>
  ({ content, stop_reason, model: "claude-haiku-5-5", usage: { input_tokens: 1_000_000, output_tokens: 1_000_000 } }) as unknown as Anthropic.Message;

describe("parseAnswer", () => {
  it("зводить частини однієї статті до одного джерела", () => {
    const hits = [hit("40", "a"), hit("75"), hit("40", "b")];
    const answer = parseAnswer(message([{ type: "thinking", thinking: "" }, text("Так.", 1), text(" Але.", 0, 2)]), hits);
    expect(answer.refused).toBe(false);
    expect(answer.sources.map((s) => s.unitKey)).toEqual(["75", "40"]);
    expect(answer.segments.map((s) => s.sources)).toEqual([[0], [1]]);
    expect(answer.segments[0].quotes).toEqual(["Цитата."]);
    expect(answer.usage.costUsd).toBeCloseTo(0.6);
  });

  it("позначку неповної відповіді перетворює на поле, а не показує", () => {
    const answer = parseAnswer(message([text("НЕПОВНА_ВІДПОВІДЬ\n\n"), text("Є лише близька норма.", 0)]), [hit("75")]);
    expect(answer).toMatchObject({ refused: false, partial: true, segments: [{ text: "Є лише близька норма." }] });
  });

  it.each([
    ["модель сказала, що відповіді немає", message([text("НЕМАЄ_ВІДПОВІДІ")])],
    ["відповідь без цитат", message([text("Мінімальна зарплата 8000 грн.")])],
    ["модель відмовилася", message([text("Почало", 0)], "refusal")],
  ])("відмова: %s", (_, reply) => {
    expect(parseAnswer(reply, [hit("75")])).toMatchObject({ refused: true, segments: [], sources: [] });
  });
});

it("toDocument робить кожен абзац окремою одиницею цитування", () => {
  expect(toDocument(hit("75"))).toMatchObject({
    title: "Стаття 75. Назва",
    source: { content: [{ text: "Перший абзац." }, { text: "Другий абзац." }] },
    citations: { enabled: true },
  });
});

it("після дати продовження бот не стверджує, що воєнний стан діє", () => {
  expect(systemPrompt(MARTIAL_LAW_UNTIL)).toContain("зараз діє");
  expect(systemPrompt("2099-01-01")).toContain("невідомо");
});
