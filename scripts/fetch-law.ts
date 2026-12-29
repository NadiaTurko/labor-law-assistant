import { writeFile } from "node:fs/promises";
import { extractLawPage } from "../src/lib/laws/extract";
import { getLaw, lawPrintUrl } from "../src/lib/laws/registry";

const law = getLaw(process.argv[2] ?? "kzpp");
const url = lawPrintUrl(law);
const path = `data/raw/${law.slug}.html`;

const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; labor-law-assistant)" } });
// Захист від ботів відповідає 202 з порожнім тілом, тому перевірки response.ok замало.
if (response.status !== 200) {
  console.error(
    `Сайт Ради не віддав сторінку скрипту (код ${response.status}). ` +
      `Відкрийте ${url} у браузері та збережіть її (лише HTML) як ${path}.`,
  );
  process.exit(1);
}

const html = Buffer.from(await response.arrayBuffer());
const { revisionDate, paragraphs } = extractLawPage(html);
await writeFile(path, html);
console.log(`${law.title}: редакція від ${revisionDate}, абзаців: ${paragraphs.length} → ${path}`);
