import { readFile, writeFile } from "node:fs/promises";
import { chunkUnits } from "../src/lib/laws/chunk";
import { extractLawPage } from "../src/lib/laws/extract";
import { parseLaw } from "../src/lib/laws/parse";
import { getLaw } from "../src/lib/laws/registry";

const law = getLaw(process.argv[2] ?? "kzpp");
const { revisionDate, paragraphs } = extractLawPage(await readFile(`data/raw/${law.slug}.html`, "utf8"));
const { units, removed } = parseLaw(paragraphs);
const chunks = chunkUnits(units);

const empty = units.filter((unit) => unit.paragraphs.length === 0);
if (empty.length > 0) {
  console.warn(`Без тексту: ${empty.map((unit) => unit.label).join(", ")}`);
}

const path = `data/parsed/${law.slug}.json`;
await writeFile(path, JSON.stringify({ law, revisionDate, removed, chunks }, null, 2));

const articles = units.filter((unit) => unit.kind === "article").length;
console.log(
  `Редакція від ${revisionDate}. Чинних статей: ${articles}, виключених: ${removed.length}, ` +
    `інших положень: ${units.length - articles}, фрагментів: ${chunks.length} → ${path}`,
);
