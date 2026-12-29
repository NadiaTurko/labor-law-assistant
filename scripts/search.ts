import { withDb } from "../src/lib/db/client";
import { searchByVector } from "../src/lib/search/vector";
import { embed } from "../src/lib/search/voyage";

const question = process.argv.slice(2).join(" ").trim();
if (!question) {
  console.error('Приклад: npm run search -- "скільки днів відпустки мені належить"');
  process.exit(1);
}

const { embeddings } = await embed([question], { inputType: "query" });
const hits = await withDb((db) => searchByVector(db, embeddings[0]));

if (hits.length === 0) console.log("Нічого не знайдено. Чи запускали ви npm run db:embed?");
for (const { similarity, label, title, content, url } of hits) {
  console.log(`\n${similarity.toFixed(3)}  ${label}. ${title}\n       ${content.slice(0, 160).replace(/\n/g, " ")}…\n       ${url}`);
}
