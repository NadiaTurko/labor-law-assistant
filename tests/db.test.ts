import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadLaw } from "../src/lib/db/load";
import { migrate } from "../src/lib/db/migrate";
import { chunkUnits } from "../src/lib/laws/chunk";
import type { LawUnit } from "../src/lib/laws/parse";
import { LAWS } from "../src/lib/laws/registry";
import { embedPendingChunks } from "../src/lib/search/embed-chunks";
import { searchByStems } from "../src/lib/search/keywords";
import { SEARCH_METHODS } from "../src/lib/search/methods";
import { searchByVector } from "../src/lib/search/vector";
import { EMBEDDING_DIMENSIONS } from "../src/lib/search/voyage";

const adminUrl = process.env.TEST_DATABASE_URL;

const article = (key: string, text: string): LawUnit => ({
  kind: "article", key, label: `Стаття ${key}`, title: `Назва ${key}`, chapter: null,
  anchor: `n${key}`, paragraphs: [text], notes: [],
});

/** Замість Voyage: текст зі словом «відпустка» дивиться в один бік, решта — в інший. */
const vectorFor = (text: string) => {
  const vector = new Array(EMBEDDING_DIMENSIONS).fill(0);
  vector[text.includes("відпустка") ? 0 : 1] = 1;
  return vector;
};
const fakeEmbed = (calls: string[]) => async (texts: string[]) => {
  calls.push(...texts);
  return { embeddings: texts.map(vectorFor), tokens: texts.length };
};

// Створює окрему базу й видаляє її після тестів, тож ваші дані не зачіпає.
describe.skipIf(!adminUrl)("база даних", () => {
  const name = `labor_law_test_${process.pid}`;
  let admin: Client;
  let db: Client;

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    await admin.query(`create database ${name}`);
    const url = new URL(adminUrl!);
    url.pathname = `/${name}`;
    db = new Client({ connectionString: url.toString() });
    await db.connect();
    await migrate(db);
  });

  afterAll(async () => {
    await db?.end();
    await admin?.query(`drop database if exists ${name}`);
    await admin?.end();
  });

  it("проходить шлях від завантаження до пошуку й оновлює лише змінене", async () => {
    const load = (revision: string, units: LawUnit[]) => loadLaw(db, LAWS.kzpp, revision, chunkUnits(units));
    const units = [article("40", "Звільнення."), article("75", "Щорічна відпустка 24 дні.")];

    expect(await load("2026-01-01", units)).toEqual({ added: 2, closed: 0, unchanged: 0 });
    expect(await load("2026-01-01", units)).toEqual({ added: 0, closed: 0, unchanged: 2 });

    const calls: string[] = [];
    expect((await embedPendingChunks(db, fakeEmbed(calls))).embedded).toBe(2);
    expect(calls[1]).toBe("Кодекс законів про працю України. Стаття 75. Назва 75\nЩорічна відпустка 24 дні.");
    expect((await embedPendingChunks(db, fakeEmbed(calls))).embedded).toBe(0);

    const [hit] = await searchByVector(db, vectorFor("відпустка"), 1);
    expect(hit).toMatchObject({ unitKey: "75", similarity: 1, url: "https://zakon.rada.gov.ua/laws/show/322-08#n75" });

    const changed = [units[0], article("75", "Щорічна відпустка 28 днів.")];
    expect(await load("2026-02-01", changed)).toEqual({ added: 1, closed: 1, unchanged: 1 });
    expect((await embedPendingChunks(db, fakeEmbed(calls))).embedded).toBe(1);

    const [updated] = await searchByVector(db, vectorFor("відпустка"), 5);
    expect(updated.content).toContain("28 днів");
    expect(await searchByVector(db, vectorFor("відпустка"), 5)).toHaveLength(2);

    expect((await searchByStems(db, "скільки днів відпустки?")).map((h) => h.unitKey)).toEqual(["75"]);
    expect(await searchByStems(db, "чи я")).toEqual([]);

    // «Rerank» перевертає порядок, а гібридний пошук дає йому обидва фрагменти.
    const reversed = await SEARCH_METHODS["hybrid-rerank"]({
      db, question: "відпустка", limit: 1,
      embedQuery: async () => vectorFor("відпустка"),
      rerank: async (_, documents) => documents.map((_text, i) => i).reverse(),
    });
    expect(reversed.map((h) => h.unitKey)).toEqual(["40"]);

    await expect(load("2026-01-01", units)).rejects.toThrow("новіша редакція");
  });
});
