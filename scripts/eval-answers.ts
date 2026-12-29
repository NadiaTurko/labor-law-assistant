import Anthropic from "@anthropic-ai/sdk";
import { answerQuestion, chatModel, type Answer } from "../src/lib/chat/answer";
import { withDb } from "../src/lib/db/client";
import { loadQuestions, type EvalQuestion } from "../src/lib/eval/questions";
import type { SearchHit } from "../src/lib/search/hit";
import { searchByVector } from "../src/lib/search/vector";
import { embed } from "../src/lib/search/voyage";

const CONCURRENCY = 5;

const questions = await loadQuestions();
const { embeddings } = await embed(questions.map((q) => q.question), { inputType: "query" });
const hits = await withDb(async (db) => {
  const results: SearchHit[][] = [];
  for (const embedding of embeddings) results.push(await searchByVector(db, embedding));
  return results;
});

const client = new Anthropic();
const results: { question: EvalQuestion; answer: Answer }[] = [];
for (let i = 0; i < questions.length; i += CONCURRENCY) {
  const batch = questions.slice(i, i + CONCURRENCY);
  const answers = await Promise.all(batch.map((q, j) => answerQuestion(client, q.question, hits[i + j])));
  results.push(...batch.map((question, j) => ({ question, answer: answers[j] })));
  console.log(`${results.length} з ${questions.length}`);
}

const answerable = results.filter(({ question }) => question.type !== "refusal");
const unanswerable = results.filter(({ question }) => question.type === "refusal");
const citesExpected = ({ question, answer }: (typeof results)[number]) =>
  answer.sources.some((source) => question.articles.includes(source.unitKey));

const share = (count: number, total: number) => `${count} з ${total} (${Math.round((count / total) * 100)}%)`;
console.log(`\nМодель: ${chatModel()}`);
console.table({
  "Цитує правильну статтю": share(answerable.filter(citesExpected).length, answerable.length),
  "Даремно відмовив": share(answerable.filter(({ answer }) => answer.refused).length, answerable.length),
  "Чесно відмовив": share(unanswerable.filter(({ answer }) => answer.refused).length, unanswerable.length),
  "Вартість усіх питань": `$${results.reduce((sum, { answer }) => sum + (answer.usage.costUsd ?? 0), 0).toFixed(4)}`,
});

for (const result of results) {
  const { question, answer } = result;
  const ok = question.type === "refusal" ? answer.refused : citesExpected(result);
  if (ok) continue;
  const got = answer.refused ? "відмова" : `цитує ${answer.sources.map((s) => s.unitKey).join(", ")}`;
  console.log(`✗ ${question.id}. ${question.question} Треба: ${question.articles.join(", ") || "відмова"}. Маємо: ${got}`);
}
