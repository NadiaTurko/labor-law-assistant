import { withDb } from "../src/lib/db/client";

interface Row {
  question: string;
  standalone_question: string | null;
  answer: string | null;
  created_at: Date;
  labels: string[] | null;
}

await withDb(async (db) => {
  const { rows: [total] } = await db.query<{ good: string; bad: string }>(
    "select count(*) filter (where helpful) as good, count(*) filter (where not helpful) as bad from query_logs",
  );
  console.log(`Корисно: ${total.good}. Не корисно: ${total.bad}.`);

  const { rows } = await db.query<Row>(
    `select question, standalone_question, answer, created_at,
            (select array_agg(c.label order by array_position(q.chunk_ids, c.id)) from chunks c where c.id = any(q.chunk_ids)) as labels
     from query_logs q where helpful = false order by created_at desc limit 50`,
  );
  for (const row of rows) {
    console.log(`\n${row.created_at.toISOString().slice(0, 10)}  ${row.question}`);
    if (row.standalone_question) console.log(`  Зрозумів як: ${row.standalone_question}`);
    console.log(`  Знайдено: ${row.labels?.join(", ") ?? "нічого"}`);
    console.log(`  Відповідь: ${row.answer ?? "відмова"}`);
  }
  if (rows.length > 0) console.log("\nСлабкі питання варто додати в eval/questions.json з правильною статтею.");
});
