import Anthropic from "@anthropic-ai/sdk";
import { toStandalone } from "../src/lib/chat/follow-up";
import { withDb } from "../src/lib/db/client";
import { mean, recall } from "../src/lib/eval/metrics";
import { assertEvidence, loadFollowUps } from "../src/lib/eval/questions";
import { saveResults, today } from "../src/lib/eval/results";
import { articleRef } from "../src/lib/search/hit";
import { searchByVector } from "../src/lib/search/vector";
import { embed } from "../src/lib/search/voyage";

const items = await loadFollowUps();
const client = new Anthropic();
const rewritten = await Promise.all(items.map((item) => toStandalone(client, item.question, item.history)));

// Обидва варіанти одним запитом до Voyage.
const texts = [...items.map((item) => item.question), ...rewritten.map((item) => item.question)];
const { embeddings } = await embed(texts, { inputType: "query" });

await withDb(async (db) => {
  await assertEvidence(db, items);
  const recallAt = async (articles: string[], embedding: number[]) =>
    recall(articles, (await searchByVector(db, embedding, 5)).map(articleRef));

  const before: number[] = [];
  const after: number[] = [];
  for (const [i, item] of items.entries()) {
    before.push(await recallAt(item.articles, embeddings[i]));
    after.push(await recallAt(item.articles, embeddings[items.length + i]));
    console.log(`${after[i] === 1 ? "✓" : "✗"} ${item.question} → ${rewritten[i].question} (ст. ${item.articles.join(", ")})`);
  }
  const summary = { measuredAt: today(), questions: items.length, recallBefore: mean(before), recallAfter: mean(after) };
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  console.log(`\nRecall@5 без історії: ${percent(summary.recallBefore)}, з історією: ${percent(summary.recallAfter)}`);
  await saveResults((results) => {
    results.followUps = summary;
  });
});
