import type Anthropic from "@anthropic-ai/sdk";
import { expect, it } from "vitest";
import { parseHistory, toStandalone } from "../src/lib/chat/follow-up";
import { visitorKey } from "../src/lib/chat/guard";

const clientSaying = (text: string, stop_reason = "end_turn") =>
  ({
    messages: {
      create: async () => ({
        content: [{ type: "text", text }], stop_reason, model: "claude-haiku-5-5",
        usage: { input_tokens: 10, output_tokens: 5 },
      }),
    },
  }) as unknown as Anthropic;
const history = [{ question: "За скільки мають попередити про звільнення?", answer: "За два місяці." }];

it("перше питання не чіпає і Claude не викликає", async () => {
  expect(await toStandalone({} as Anthropic, "Що таке мобінг?", [])).toEqual({ question: "Що таке мобінг?", usage: null });
});

it("уточнення переписує, а невдалу відповідь моделі відкидає", async () => {
  const full = "За скільки мають попередити про звільнення на випробувальному?";
  expect((await toStandalone(clientSaying(full), "А на випробувальному?", history)).question).toBe(full);
  for (const bad of [clientSaying(""), clientSaying("довго ".repeat(200)), clientSaying("Ні", "refusal")]) {
    expect((await toStandalone(bad, "А на випробувальному?", history)).question).toBe("А на випробувальному?");
  }
});

it("історію з браузера перевіряє й обрізає", () => {
  expect(parseHistory("x")).toEqual([]);
  expect(parseHistory([null, { question: 1 }, { question: "а", answer: 5 }])).toEqual([{ question: "а", answer: null }]);
  const [turn] = parseHistory([{ question: "я".repeat(9999), answer: "я".repeat(9999) }]);
  expect([turn.question.length, turn.answer?.length]).toEqual([500, 1000]);
  expect(parseHistory(Array(10).fill({ question: "а" }))).toHaveLength(3);
});

it("ключ відвідувача не містить IP і щодня інший", () => {
  const headers = new Headers({ "x-forwarded-for": "203.0.113.7" });
  expect(visitorKey(headers, "2026-12-30")).not.toContain("203.0.113.7");
  expect(visitorKey(headers, "2026-12-30")).toBe(visitorKey(headers, "2026-12-30"));
  expect(visitorKey(headers, "2026-12-30")).not.toBe(visitorKey(headers, "2026-12-31"));
});
