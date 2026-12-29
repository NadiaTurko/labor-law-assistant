import { writeFile } from "node:fs/promises";
import { extractLawPage } from "../src/lib/laws/extract";
import { getLaw, lawPrintUrl } from "../src/lib/laws/registry";

const law = getLaw(process.argv[2] ?? "kzpp");
const url = lawPrintUrl(law);
const path = `data/raw/${law.slug}.html`;

const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; labor-law-assistant)" } });
if (!response.ok) {
  throw new Error(
    `Рада відповіла ${response.status}. Відкрийте ${url} у браузері та збережіть сторінку як ${path}.`,
  );
}

const html = await response.text();
const { revisionDate, paragraphs } = extractLawPage(html);
await writeFile(path, html);
console.log(`${law.title}: редакція від ${revisionDate}, абзаців: ${paragraphs.length} → ${path}`);
