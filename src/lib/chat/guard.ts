import { createHmac } from "node:crypto";
import type { Queryable } from "../db/client";

/** Скільки питань дозволено. Кожне коштує грошей, а сайт відкритий для всіх. */
const PER_VISITOR_MINUTE = 5;
const PER_VISITOR_DAY = 30;
const PER_SITE_DAY = 300;
const DEFAULT_DAILY_BUDGET_USD = 1;

export const dailyBudget = () => {
  const value = Number(process.env.DAILY_BUDGET_USD || DEFAULT_DAILY_BUDGET_USD);
  // Помилка в налаштуваннях не має вимикати захист.
  return Number.isFinite(value) ? value : DEFAULT_DAILY_BUDGET_USD;
};

/**
 * IP-адресу не зберігаємо: лише хеш, який щодня інший. Секретом слугує адреса бази, бо її знає
 * тільки сервер. Vercel сам записує x-forwarded-for і не пропускає підроблений.
 */
export function visitorKey(headers: Headers, day = new Date().toISOString().slice(0, 10)): string {
  const ip = headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  return createHmac("sha256", process.env.DATABASE_URL ?? "").update(`${day} ${ip}`).digest("hex").slice(0, 32);
}

/** Рахує запит одним атомарним оператором, тож паралельні запити ліміт не обійдуть. */
async function take(db: Queryable, key: string, window: "1 minute" | "1 day", limit: number): Promise<boolean> {
  const { rows } = await db.query<{ count: number }>(
    `insert into rate_limits (key, window_start)
     values ($1, date_bin($2::interval, now(), '1970-01-01T00:00:00Z'))
     on conflict (key, window_start) do update set count = rate_limits.count + 1
     returning count`,
    [`${window}:${key}`, window],
  );
  return rows[0].count <= limit;
}

/** Повертає пояснення для людини, якщо відповідати не можна, інакше null. */
export async function refuseOverLimit(db: Queryable, visitor: string, budget = dailyBudget()): Promise<string | null> {
  if (!(await take(db, visitor, "1 minute", PER_VISITOR_MINUTE))) {
    return "Забагато питань за хвилину. Спробуйте трохи згодом.";
  }
  if (!(await take(db, visitor, "1 day", PER_VISITOR_DAY))) {
    return "Ви вичерпали ліміт питань на сьогодні. Повертайтеся завтра.";
  }

  const { rows } = await db.query<{ spent: number }>(
    `select coalesce(sum(cost_usd), 0)::float8 as spent from query_logs
     where created_at >= date_bin('1 day', now(), '1970-01-01T00:00:00Z')`,
  );
  if (rows[0].spent >= budget || !(await take(db, "site", "1 day", PER_SITE_DAY))) {
    return "Демо вичерпало денний ліміт. Повертайтеся завтра.";
  }

  await db.query("delete from rate_limits where window_start < now() - interval '2 days'");
  return null;
}
