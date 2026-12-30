import type { Answer, Source } from "../chat/answer";

const cite = ({ lawSlug, label, lawTitle }: Source) => (lawSlug === "kzpp" ? label : `${label}, ${lawTitle}`);

/** Відповідь для термінала: текст із номерами статей на місці цитат. */
export const answerText = ({ refused, partial, segments, sources }: Answer) =>
  refused
    ? "відмова"
    : (partial ? "(прямої відповіді немає) " : "") +
      segments.map((s) => s.text + s.sources.map((i) => ` [${cite(sources[i])}]`).join("")).join("");
