import Anthropic from "@anthropic-ai/sdk";
import { answerQuestion, chatModel } from "../src/lib/chat/answer";
import { withDb } from "../src/lib/db/client";
import { answerText } from "../src/lib/eval/answer-text";
import { assertEvidence, loadPublicQuestions } from "../src/lib/eval/questions";
import { saveResults, today, type PublicResult } from "../src/lib/eval/results";
import { articleRef } from "../src/lib/search/hit";
import { searchForChat } from "../src/lib/search/vector";
import { embed } from "../src/lib/search/voyage";

const questions = await loadPublicQuestions();
const { embeddings } = await embed(questions.map((q) => q.question), { inputType: "query" });
const client = new Anthropic();

const result: PublicResult = {
  measuredAt: today(), model: chatModel(), answerable: 0, found: 0, citedExpected: 0, unanswerable: 0, rightlyRefused: 0,
};

let admittedGap = 0;
await withDb(async (db) => {
  await assertEvidence(db, questions.filter((q) => q.type !== "refusal"));

  for (const [i, { id, question, articles }] of questions.entries()) {
    const hits = await searchForChat(db, embeddings[i]);
    const answer = await answerQuestion(client, question, hits);
    const expected = (ref: string) => articles.includes(ref);

    let ok: boolean;
    if (articles.length > 0) {
      ok = answer.sources.map(articleRef).some(expected);
      result.answerable++;
      result.found += Number(hits.slice(0, 5).map(articleRef).some(expected));
      result.citedExpected += Number(ok);
    } else {
      ok = answer.refused;
      result.unanswerable++;
      result.rightlyRefused += Number(ok);
      admittedGap += Number(answer.partial);
    }
    console.log(`\n${ok ? "✓" : "✗"} ${id}. ${question}`);
    console.log(`  Треба: ${articles.join(" або ") || "відмова"}. Знайдено: ${hits.map(articleRef).join(", ")}`);
    console.log(`  ${answerText(answer)}`);
  }
});

console.log(`\nПошук знайшов потрібну статтю: ${result.found} з ${result.answerable}`);
console.log(`Цитує потрібну статтю: ${result.citedExpected} з ${result.answerable}`);
console.log(`Чесно відмовив: ${result.rightlyRefused} з ${result.unanswerable}`);
console.log(`Не відмовив, але визнав, що прямої відповіді немає: ${admittedGap} з ${result.unanswerable}`);
result.admittedGap = admittedGap;
await saveResults((results) => {
  results.publicQuestions = result;
});
