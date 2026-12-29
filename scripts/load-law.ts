import { readFile } from "node:fs/promises";
import { withDb } from "../src/lib/db/client";
import { loadLaw } from "../src/lib/db/load";
import { getLaw } from "../src/lib/laws/registry";

const law = getLaw(process.argv[2] ?? "kzpp");
const { revisionDate, chunks } = JSON.parse(await readFile(`data/parsed/${law.slug}.json`, "utf8"));

const result = await withDb((db) => loadLaw(db, law, revisionDate, chunks));
console.log(
  `${law.title}, редакція від ${revisionDate}. ` +
    `Додано: ${result.added}, закрито: ${result.closed}, без змін: ${result.unchanged}`,
);
