import Anthropic from "@anthropic-ai/sdk";
import { answerQuestion, chatModel } from "../src/lib/chat/answer";
import { withDb } from "../src/lib/db/client";
import { loadQuestions } from "../src/lib/eval/questions";
import { saveResults, summarize, today, type SpeedResult } from "../src/lib/eval/results";
import { timed } from "../src/lib/eval/timing";
import { searchByVector } from "../src/lib/search/vector";
import { embed } from "../src/lib/search/voyage";

const all = await loadQuestions();
const count = Number(process.argv[2] ?? 20);
if (!Number.isInteger(count) || count < 1 || count > all.length) {
  console.error(`Вкажіть кількість питань від 1 до ${all.length}.`);
  process.exit(1);
}
// Рівномірно з усього набору, щоб потрапили всі типи питань.
const questions = Array.from({ length: count }, (_, i) => all[Math.floor((i * all.length) / count)]);

// Повторами керує timed(): вбудовані в SDK зіпсували б час.
const client = process.env.ANTHROPIC_API_KEY ? new Anthropic({ maxRetries: 0 }) : null;
if (!client) console.log("ANTHROPIC_API_KEY не задано, тому міряю лише пошук.");

let waits = 0;
const onWait = () => {
  waits++;
  console.log("  Ліміт API, чекаю хвилину. У замір це не входить…");
};

const embedMs: number[] = [];
const databaseMs: number[] = [];
const answerMs: number[] = [];
await withDb(async (db) => {
  // Питання одне за одним і окремими запитами, як у чаті.
  const measure = async (question: string) => {
    const embedded = await timed(() => embed([question], { inputType: "query", maxAttempts: 1 }), { onWait });
    const found = await timed(() => searchByVector(db, embedded.value.embeddings[0]));
    const answered = client && (await timed(() => answerQuestion(client, question, found.value), { onWait }));
    return { embed: embedded.ms, database: found.ms, answer: answered?.ms };
  };

  // Перший запит відкриває з'єднання, тож його час не показовий.
  await measure(questions[0].question);
  for (const { question } of questions) {
    const ms = await measure(question);
    embedMs.push(ms.embed);
    databaseMs.push(ms.database);
    if (ms.answer !== undefined) answerMs.push(ms.answer);
    console.log(`${embedMs.length} з ${count}`);
  }
});

const searchMs = embedMs.map((ms, i) => ms + databaseMs[i]);
const speed: SpeedResult = {
  measuredAt: today(),
  questions: count,
  embed: summarize(embedMs),
  database: summarize(databaseMs),
  search: summarize(searchMs),
  answer: client && { ...summarize(answerMs), model: chatModel() },
  total: client && summarize(answerMs.map((ms, i) => ms + searchMs[i])),
};

const row = (duration: { median: number; p95: number } | null) =>
  duration ? { "медіана, мс": duration.median, "p95, мс": duration.p95 } : { "медіана, мс": "—", "p95, мс": "—" };
console.table({
  "Вектор питання (Voyage)": row(speed.embed),
  "Пошук у базі": row(speed.database),
  "Пошук разом": row(speed.search),
  "Відповідь Claude": row(speed.answer),
  "Уся відповідь": row(speed.total),
});
if (waits > 0) console.log(`Очікувань через ліміти: ${waits}, до часу вони не входять.`);
await saveResults((results) => {
  results.speed = speed;
});
