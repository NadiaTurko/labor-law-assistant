import { withDb } from "../src/lib/db/client";
import { cached } from "../src/lib/eval/cache";
import { mean, recall, reciprocalRank } from "../src/lib/eval/metrics";
import { loadQuestions, type EvalQuestion } from "../src/lib/eval/questions";
import { saveResults, today, type EvalResults, type SearchResult } from "../src/lib/eval/results";
import { isSearchMethod, SEARCH_METHODS } from "../src/lib/search/methods";
import { embed, EMBEDDING_MODEL, rerank, RERANK_MODEL } from "../src/lib/search/voyage";

const TOP = 5;

const methods = process.argv.slice(2);
if (methods.length === 0 || !methods.every(isSearchMethod)) {
  console.error(`Вкажіть один чи кілька методів: ${Object.keys(SEARCH_METHODS).join(", ")}`);
  process.exit(1);
}

// Питання без відповіді в законі перевіряють відмову чату, а не пошук.
const questions = (await loadQuestions()).filter((q) => q.type !== "refusal");

const onRetry = (status: number, waitMs: number) =>
  console.log(`  Voyage відповів ${status}, чекаю ${waitMs / 1000} с…`);

// Усі питання одним запитом, але лише якщо вектори комусь потрібні.
const loadEmbeddings = () => {
  const texts = questions.map((q) => q.question);
  return cached(["embed", EMBEDDING_MODEL, texts], async () => {
    const { embeddings } = await embed(texts, { inputType: "query", onRetry });
    return embeddings;
  });
};
let embeddings: Promise<number[][]> | undefined;
const embedQuery = async (question: string) => {
  embeddings ??= loadEmbeddings();
  return (await embeddings)[questions.findIndex((q) => q.question === question)];
};
const cachedRerank = (question: string, documents: string[]) =>
  cached(["rerank", RERANK_MODEL, question, documents], () => rerank(question, documents, { onRetry }));

const percent = (value: number) => `${(value * 100).toFixed(0)}%`;

await withDb(async (db) => {
  for (const { id, articles, evidence } of questions) {
    const { rows } = await db.query(
      "select 1 from chunks where valid_to is null and unit_key = any($1) and position($2 in content) > 0 limit 1",
      [articles, evidence],
    );
    if (rows.length === 0) throw new Error(`Питання ${id}: уривка немає в статті ${articles.join(", ")}. Закон змінився?`);
  }

  const summary: Record<string, Record<string, string>> = {};
  const measured: EvalResults["search"] = {};
  for (const method of methods.filter(isSearchMethod)) {
    const scored: (EvalQuestion & { found: string[]; recall: number; rank: number })[] = [];
    for (const q of questions) {
      const hits = await SEARCH_METHODS[method]({
        db, question: q.question, limit: TOP, embedQuery, rerank: cachedRerank,
      });
      const found = hits.map((hit) => hit.unitKey);
      scored.push({ ...q, found, recall: recall(q.articles, found), rank: reciprocalRank(q.articles, found) });
      if (method.endsWith("rerank") && scored.length % 10 === 0) console.log(`  ${method}: ${scored.length} з ${questions.length}`);
    }

    const recallByType: SearchResult["recallByType"] = {};
    for (const type of new Set(scored.map((q) => q.type))) {
      const ofType = scored.filter((q) => q.type === type);
      recallByType[type] = { questions: ofType.length, recallAt5: mean(ofType.map((q) => q.recall)) };
    }
    const result: SearchResult = {
      measuredAt: today(),
      questions: scored.length,
      recallAt5: mean(scored.map((q) => q.recall)),
      hitAt1: mean(scored.map((q) => (q.rank === 1 ? 1 : 0))),
      mrr: mean(scored.map((q) => q.rank)),
      recallByType,
    };
    measured[method] = result;
    const recallOf = (type: EvalQuestion["type"]) => percent(recallByType[type]?.recallAt5 ?? 0);
    summary[method] = {
      [`Recall@${TOP}`]: percent(result.recallAt5),
      "перша правильна": percent(result.hitAt1 ?? 0),
      MRR: result.mrr.toFixed(2),
      "словами закону": recallOf("direct"),
      "як питають люди": recallOf("everyday"),
      "воєнний стан": recallOf("martial-law"),
    };

    console.log(`\n${method}`);
    for (const q of scored.filter((item) => item.recall < 1)) {
      console.log(`✗ ${q.id}. ${q.question} Треба: ${q.articles.join(", ")}. Знайдено: ${q.found.join(", ") || "нічого"}`);
    }
  }
  console.log();
  console.table(summary);
  await saveResults((results) => Object.assign(results.search, measured));
});
