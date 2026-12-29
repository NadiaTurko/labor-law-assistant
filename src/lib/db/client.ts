import { Client } from "pg";

/** Для скриптів. Чат на етапі 4 матиме власний пул з'єднань. */
export async function withDb<T>(run: (db: Client) => Promise<T>): Promise<T> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Не задано DATABASE_URL. Скопіюйте .env.example у .env.local і впишіть адресу бази.");
  }
  const db = new Client({ connectionString });
  await db.connect();
  try {
    return await run(db);
  } finally {
    await db.end();
  }
}

export async function transaction<T>(db: Client, run: () => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    const result = await run();
    await db.query("commit");
    return result;
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}
