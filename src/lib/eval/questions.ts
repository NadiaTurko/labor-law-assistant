import { readFile } from "node:fs/promises";
import type { PastTurn } from "../chat/follow-up";
import type { Queryable } from "../db/client";

export interface EvalQuestion {
  id: number;
  question: string;
  /** direct — словами закону, everyday — як питає людина, refusal — у наших законах відповіді немає. */
  type: "direct" | "everyday" | "martial-law" | "refusal";
  articles: string[];
  /** Стаття закону про воєнний стан, якої теж досить для відповіді. */
  wartimeArticle?: string;
  /** Дослівний уривок зі статті, на якому тримається відповідь. */
  evidence: string | null;
}

export const loadQuestions = async (): Promise<EvalQuestion[]> =>
  JSON.parse(await readFile("eval/questions.json", "utf8"));

/** Ситуація, про яку справжня людина запитала юриста на відкритому сайті. */
export interface PublicQuestion extends EvalQuestion {
  askedAt: string;
  source: string;
}

export const loadPublicQuestions = async (): Promise<PublicQuestion[]> =>
  JSON.parse(await readFile("eval/public-questions.json", "utf8"));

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
      `select 1 from chunks c join laws l on l.id = c.law_id
       where c.valid_to is null and position($2 in c.content) > 0
         and case l.slug when 'kzpp' then c.unit_key else l.slug || ':' || c.unit_key end = any($1)
       limit 1`,
      [articles, evidence],
    );
    if (rows.length === 0) throw new Error(`«${question}»: уривка немає в статті ${articles.join(", ")}. Закон змінився?`);
  }
}
