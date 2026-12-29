import { readFile } from "node:fs/promises";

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
