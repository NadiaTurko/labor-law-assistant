import type { Answer } from "../chat/answer";
import { articleRef } from "../search/hit";

/** Відповідь для термінала: текст із номерами статей на місці цитат. */
export const answerText = ({ refused, segments, sources }: Answer) =>
  refused
    ? "відмова"
    : segments.map((s) => s.text + s.sources.map((i) => ` [ст. ${articleRef(sources[i])}]`).join("")).join("");
