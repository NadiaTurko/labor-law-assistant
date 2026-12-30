export interface SearchHit {
  chunkId: string;
  lawSlug: string;
  lawTitle: string;
  unitKey: string;
  label: string;
  title: string;
  content: string;
  /** Посилання на місце статті на сайті Ради. */
  url: string;
}

/**
 * Номер статті, однозначний серед кількох законів: «40» — КЗпП, «martial-law:12» — інший закон.
 * У такому вигляді статті записано в тестових питаннях.
 */
export const articleRef = ({ lawSlug, unitKey }: Pick<SearchHit, "lawSlug" | "unitKey">) =>
  lawSlug === "kzpp" ? unitKey : `${lawSlug}:${unitKey}`;

/** Для запитів, де chunks має псевдонім c, а laws — l. */
export const HIT_COLUMNS = `
  c.id as "chunkId", l.slug as "lawSlug", l.title as "lawTitle", c.unit_key as "unitKey", c.label, c.title, c.content,
  l.source_url || coalesce('#' || c.anchor, '') as url`;

/** Текст, за яким моделі Voyage судять про фрагмент. Назви допомагають: абзац часто не каже, про що він. */
export const describeChunk = (chunk: Pick<SearchHit, "lawTitle" | "label" | "title" | "content">) =>
  `${chunk.lawTitle}. ${chunk.label}. ${chunk.title}\n${chunk.content}`;
