import { readFile } from "node:fs/promises";
import type { PastTurn } from "../chat/follow-up";
import type { Queryable } from "../db/client";

export interface EvalQuestion {
  id: number;
  question: string;
  /** direct — словами закону, everyday — як питає людина, refusal — у КЗпП відповіді немає. */
  type: "direct" | "everyday" | "martial-law" | "refusal";
  articles: string[];
  /** Дослівний уривок зі статті, на якому тримається відповідь. */
  evidence: string | null;
}

export const loadQuestions = async (): Promise<EvalQuestion[]> =>
  JSON.parse(await readFile("eval/questions.json", "utf8"));

export interface FollowUp {
  history: PastTurn[];
  question: string;
  articles: string[];
  evidence: string;
}

export const loadFollowUps = async (): Promise<FollowUp[]> =>
  JSON.parse(await readFile("eval/followups.json", "utf8"));

/** Замір має сенс, лише поки уривок-доказ є в чинному тексті статті. */
export async function assertEvidence(
  db: Queryable,
  items: { question: string; articles: string[]; evidence: string | null }[],
) {
  for (const { question, articles, evidence } of items) {
    const { rows } = await db.query(
      "select 1 from chunks where valid_to is null and unit_key = any($1) and position($2 in content) > 0 limit 1",
      [articles, evidence],
    );
    if (rows.length === 0) throw new Error(`«${question}»: уривка немає в статті ${articles.join(", ")}. Закон змінився?`);
  }
}
