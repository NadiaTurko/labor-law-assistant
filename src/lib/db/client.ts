import { Client, Pool, type ClientBase } from "pg";

/** Підходить і окреме з'єднання скрипта, і пул сервера. */
export type Queryable = Pick<ClientBase | Pool, "query">;

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Не задано DATABASE_URL. Скопіюйте .env.example у .env.local і впишіть адресу бази.");
  }
  return url;
}

let pool: Pool | undefined;

/** Для сервера: з'єднання створюються під час першого запиту, а не збірки. */
export const getPool = () => (pool ??= new Pool({ connectionString: databaseUrl(), max: 5 }));

/** Для скриптів: одне з'єднання, яке закривається після роботи. */
export async function withDb<T>(run: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: databaseUrl() });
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
