import Anthropic from "@anthropic-ai/sdk";
import { answerQuestion, chatModel, type Answer } from "../src/lib/chat/answer";
import { withDb } from "../src/lib/db/client";
import { answerText } from "../src/lib/eval/answer-text";
import { acceptedArticles, mean } from "../src/lib/eval/metrics";
import { loadQuestions, type EvalQuestion } from "../src/lib/eval/questions";
import { saveResults, today, type AnswersResult } from "../src/lib/eval/results";
import { articleRef, type SearchHit } from "../src/lib/search/hit";
import { searchForChat } from "../src/lib/search/vector";
import { embed } from "../src/lib/search/voyage";

const CONCURRENCY = 5;

const all = await loadQuestions();
// Номери питань після команди: лише показати відповіді, загального заміру не чіпати.
const ids = process.argv.slice(2).map(Number);
const unknown = ids.filter((id) => !all.some((q) => q.id === id));
if (unknown.length > 0) {
  console.error(`Немає питань з такими номерами: ${unknown.join(", ")}`);
  process.exit(1);
}
const questions = ids.length > 0 ? all.filter((q) => ids.includes(q.id)) : all;
const { embeddings } = await embed(questions.map((q) => q.question), { inputType: "query" });
const hits = await withDb(async (db) => {
  const results: SearchHit[][] = [];
  for (const embedding of embeddings) results.push(await searchForChat(db, embedding));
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

if (ids.length > 0) {
  for (const { question, answer } of results) {
    console.log(`\n${question.id}. ${question.question} (треба: ${question.articles.join(", ") || "відмова"})\n${answerText(answer)}`);
  }
  process.exit(0);
}

const answerable = results.filter(({ question }) => question.type !== "refusal");
const unanswerable = results.filter(({ question }) => question.type === "refusal");
const citesExpected = ({ question, answer }: (typeof results)[number]) =>
  answer.sources.some((source) => acceptedArticles(question).includes(articleRef(source)));

const costs = results.flatMap(({ answer }) => answer.usage.costUsd ?? []);
const summary: AnswersResult = {
  measuredAt: today(),
  model: chatModel(),
  answerable: answerable.length,
  citedExpected: answerable.filter(citesExpected).length,
  wronglyRefused: answerable.filter(({ answer }) => answer.refused).length,
  unanswerable: unanswerable.length,
  rightlyRefused: unanswerable.filter(({ answer }) => answer.refused).length,
  admittedGap: unanswerable.filter(({ answer }) => answer.partial).length,
  meanInputTokens: Math.round(mean(results.map(({ answer }) => answer.usage.inputTokens))),
  meanOutputTokens: Math.round(mean(results.map(({ answer }) => answer.usage.outputTokens))),
  meanCostUsd: costs.length === results.length ? mean(costs) : null,
};

// Закон про воєнний стан змінює ці відповіді, тож модель має його бачити.
const wartime = results.flatMap(({ question }, i) => (question.wartimeArticle ? [hits[i].map(articleRef).includes(question.wartimeArticle)] : []));

const share = (count: number, total: number) => `${count} з ${total} (${Math.round((count / total) * 100)}%)`;
console.log(`\nМодель: ${summary.model}`);
console.table({
  "Цитує правильну статтю": share(summary.citedExpected, summary.answerable),
  "Даремно відмовив": share(summary.wronglyRefused, summary.answerable),
  "Чесно відмовив": share(summary.rightlyRefused, summary.unanswerable),
  "Не відмовив, але визнав, що прямої відповіді немає": share(summary.admittedGap ?? 0, summary.unanswerable),
  "Сказав, що прямої відповіді немає, хоча стаття є": share(answerable.filter(({ answer }) => answer.partial).length, summary.answerable),
  "Бачив потрібну норму воєнного стану": share(wartime.filter(Boolean).length, wartime.length),
  "Токенів на відповідь": `${summary.meanInputTokens} на вході, ${summary.meanOutputTokens} на виході`,
  "Вартість відповіді": summary.meanCostUsd === null ? "невідома" : `$${summary.meanCostUsd.toFixed(5)}`,
});

for (const result of results) {
  const { question, answer } = result;
  const ok = question.type === "refusal" ? answer.refused : citesExpected(result);
  if (ok) continue;
  const got = answer.refused ? "відмова" : `цитує ${answer.sources.map(articleRef).join(", ")}`;
  console.log(`✗ ${question.id}. ${question.question} Треба: ${acceptedArticles(question).join(", ") || "відмова"}. Маємо: ${got}`);
  if (!answer.refused) console.log(`  ${answerText(answer)}`);
}

await saveResults((saved) => {
  saved.answers = summary;
});
