import { readdir, readFile } from "node:fs/promises";
import type { Client } from "pg";
import { transaction } from "./client";

const DIR = "supabase/migrations";

/**
 * Мінімальний раннер, щоб не вимагати Supabase CLI. Формат файлів сумісний з `supabase db push`,
 * але журнали в них різні: оберіть один спосіб і тримайтеся його.
 */
export async function migrate(db: Client): Promise<string[]> {
  await db.query(
    "create table if not exists applied_migrations (name text primary key, applied_at timestamptz default now())",
  );
  await db.query("alter table applied_migrations enable row level security");
  const { rows } = await db.query<{ name: string }>("select name from applied_migrations");
  const done = new Set(rows.map((row) => row.name));

  const pending = (await readdir(DIR)).filter((file) => file.endsWith(".sql") && !done.has(file)).sort();
  for (const name of pending) {
    const sql = await readFile(`${DIR}/${name}`, "utf8");
    await transaction(db, async () => {
      await db.query(sql);
      await db.query("insert into applied_migrations (name) values ($1)", [name]);
    });
  }
  return pending;
}
