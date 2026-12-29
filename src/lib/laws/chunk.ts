import { createHash } from "node:crypto";
import type { LawUnit } from "./parse";

export interface LawChunk {
  kind: LawUnit["kind"];
  unitKey: string;
  label: string;
  title: string;
  chapter: string | null;
  anchor: string | null;
  /** 0 для першої частини; більше нуля, якщо статтю довелося поділити. */
  partIndex: number;
  content: string;
  notes: string[];
  /** Змінюється разом із текстом або підписом, тож показує, що фрагмент треба оновити. */
  contentHash: string;
}

/** ~700 токенів українською: вміщує більшість статей цілком. */
export const MAX_CHUNK_CHARS = 2000;

/**
 * Ділить статтю на частини лише між абзацами. Якщо межа припала на перелік,
 * повторює його вступний абзац: «4) прогулу» без слів «договір може бути
 * розірваний лише у випадках» нічого не означає.
 */
export function splitParagraphs(paragraphs: string[], maxChars = MAX_CHUNK_CHARS): string[] {
  const parts: string[] = [];
  let part: string[] = [];
  let size = 0;
  let listIntro: string | null = null;

  for (const paragraph of paragraphs) {
    if (part.length > 0 && size + paragraph.length > maxChars) {
      parts.push(part.join("\n"));
      part = listIntro ? [listIntro] : [];
      size = listIntro?.length ?? 0;
    }
    part.push(paragraph);
    size += paragraph.length + 1;

    if (paragraph.endsWith(":")) listIntro = paragraph;
    else if (!/[;}]$/.test(paragraph)) listIntro = null;
  }
  if (part.length > 0) parts.push(part.join("\n"));
  return parts;
}

export function chunkUnits(units: LawUnit[], maxChars = MAX_CHUNK_CHARS): LawChunk[] {
  return units.flatMap(({ key, paragraphs, notes, ...unit }) =>
    splitParagraphs(paragraphs, maxChars).map((content, partIndex) => ({
      ...unit,
      unitKey: key,
      partIndex,
      content,
      notes,
      contentHash: createHash("sha256")
        .update([unit.label, unit.title, unit.chapter ?? "", content].join("\n"))
        .digest("hex"),
    })),
  );
}
