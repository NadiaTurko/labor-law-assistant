import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const DIR = "data/cache";

/**
 * Зберігає відповіді Voyage на диск. Перерваний через ліміти замір продовжується з того самого
 * місця, а повторний не витрачає токенів.
 */
export async function cached<T>(key: unknown, compute: () => Promise<T>): Promise<T> {
  const path = `${DIR}/${createHash("sha256").update(JSON.stringify(key)).digest("hex")}.json`;
  const saved = await readFile(path, "utf8").catch(() => null);
  if (saved !== null) return JSON.parse(saved) as T;
  const value = await compute();
  await mkdir(DIR, { recursive: true });
  await writeFile(path, JSON.stringify(value));
  return value;
}
