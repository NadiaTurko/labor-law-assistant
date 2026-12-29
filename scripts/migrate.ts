import { readdir, readFile } from "node:fs/promises";
import { transaction, withDb } from "../src/lib/db/client";

// Мінімальний раннер, щоб не вимагати Supabase CLI. Формат файлів сумісний з `supabase db push`,
// але журнали в них різні: оберіть один спосіб і тримайтеся його.
const dir = "supabase/migrations";

await withDb(async (db) => {
  await db.query("create table if not exists applied_migrations (name text primary key, applied_at timestamptz default now())");
  await db.query("alter table applied_migrations enable row level security");
  const { rows } = await db.query<{ name: string }>("select name from applied_migrations");
  const applied = new Set(rows.map((row) => row.name));

  for (const name of (await readdir(dir)).filter((file) => file.endsWith(".sql")).sort()) {
    if (applied.has(name)) continue;
    const sql = await readFile(`${dir}/${name}`, "utf8");
    await transaction(db, async () => {
      await db.query(sql);
      await db.query("insert into applied_migrations (name) values ($1)", [name]);
    });
    console.log(`Застосовано ${name}`);
  }
  console.log("База актуальна");
});
