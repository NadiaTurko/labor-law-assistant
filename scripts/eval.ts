import type { Client } from "pg";
import { withDb } from "../src/lib/db/client";
import { mean, recall, reciprocalRank } from "../src/lib/eval/metrics";
import { loadQuestions, type EvalQuestion } from "../src/lib/eval/questions";
import { searchByKeywords } from "../src/lib/search/keywords";
import { searchByVector } from "../src/lib/search/vector";
import { embed } from "../src/lib/search/voyage";

const TOP = 5;

type Search = (db: Client, questions: EvalQuestion[]) => Promise<{ unitKey: string }[][]>;

const each =
  (search: (db: Client, question: string) => Promise<{ unitKey: string }[]>): Search =>
  async (db, questions) => {
    const results = [];
    for (const { question } of questions) results.push(await search(db, question));
    return results;
  };

const METHODS: Record<string, Search> = {
  "keywords-all": each((db, question) => searchByKeywords(db, question, "all", TOP)),
  "keywords-any": each((db, question) => searchByKeywords(db, question, "any", TOP)),
  vector: async (db, questions) => {
    const { embeddings } = await embed(questions.map((q) => q.question), { inputType: "query" });
    const results = [];
    for (const embedding of embeddings) results.push(await searchByVector(db, embedding, TOP));
    return results;
  },
};

const method = process.argv[2];
if (!METHODS[method]) {
  console.error(`Вкажіть метод: ${Object.keys(METHODS).join(", ")}`);
  process.exit(1);
}

// Питання без відповіді в законі перевіряють відмову чату, а не пошук.
const questions = (await loadQuestions()).filter((q) => q.type !== "refusal");

await withDb(async (db) => {
  for (const { id, articles, evidence } of questions) {
    const { rows } = await db.query(
      "select 1 from chunks where valid_to is null and unit_key = any($1) and position($2 in content) > 0 limit 1",
      [articles, evidence],
    );
    if (rows.length === 0) throw new Error(`Питання ${id}: уривка немає в статті ${articles.join(", ")}. Закон змінився?`);
  }

  const results = await METHODS[method](db, questions);
  const scored = questions.map((q, i) => {
    const found = results[i].map((hit) => hit.unitKey);
    return { ...q, found, recall: recall(q.articles, found), rank: reciprocalRank(q.articles, found) };
  });

  const row = (name: string, items: typeof scored) => ({
    питання: name,
    кількість: items.length,
    [`Recall@${TOP}`]: `${(mean(items.map((q) => q.recall)) * 100).toFixed(0)}%`,
    MRR: mean(items.map((q) => q.rank)).toFixed(2),
  });
  const types = [...new Set(scored.map((q) => q.type))];
  console.log(`Метод: ${method}`);
  console.table([...types.map((type) => row(type, scored.filter((q) => q.type === type))), row("усі", scored)]);

  for (const q of scored.filter((item) => item.recall < 1)) {
    console.log(`✗ ${q.id}. ${q.question} Треба: ${q.articles.join(", ")}. Знайдено: ${q.found.join(", ") || "нічого"}`);
  }
});
