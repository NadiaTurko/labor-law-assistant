export interface SearchHit {
  chunkId: string;
  lawTitle: string;
  unitKey: string;
  label: string;
  title: string;
  content: string;
  /** Посилання на місце статті на сайті Ради. */
  url: string;
}

/** Для запитів, де chunks має псевдонім c, а laws — l. */
export const HIT_COLUMNS = `
  c.id as "chunkId", l.title as "lawTitle", c.unit_key as "unitKey", c.label, c.title, c.content,
  l.source_url || coalesce('#' || c.anchor, '') as url`;

/** Текст, за яким моделі Voyage судять про фрагмент. Назви допомагають: абзац часто не каже, про що він. */
export const describeChunk = (chunk: Pick<SearchHit, "lawTitle" | "label" | "title" | "content">) =>
  `${chunk.lawTitle}. ${chunk.label}. ${chunk.title}\n${chunk.content}`;
