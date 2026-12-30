import type { Paragraph } from "./extract";

export interface LawUnit {
  /** Стаття або пункт розділу без статей (наприклад, прикінцеві положення). */
  kind: "article" | "provision";
  /** Стабільний ключ у межах закону: «40», «5-1», «XIX.2». */
  key: string;
  /** Підпис для цитати: «Стаття 40», «Глава XIX, пункт 2». */
  label: string;
  title: string;
  chapter: string | null;
  anchor: string | null;
  /** Абзаци чинного тексту разом із примітками, що впливають на дію норми. */
  paragraphs: string[];
  /** Історія змін («{Стаття 40 із змінами…}»): зберігаємо, але не шукаємо по ній. */
  notes: string[];
}

export interface ParsedLaw {
  units: LawUnit[];
  /** Номери статей, які виключено або які втратили чинність. */
  removed: string[];
}

const CHAPTER = /^(глава|розділ)\s+([IVXLC]+(?:-[А-ЯІЇЄҐ])?)\s+(.+)$/i;
/** У коротких законах прикінцеві положення йдуть без номера розділу. */
const FINAL_PROVISIONS = /^ПРИКІНЦЕВІ(?: ТА ПЕРЕХІДНІ)? ПОЛОЖЕННЯ$/;
const ARTICLE = /^Стаття (\d+(?:-\d+)?)\.\s*(.*)$/;
const REMOVED = /^\{Статт[юя] (\d+(?:-\d+)?) (?:виключен|втратил)/;
const POINT = /^(\d+(?:-\d+)?)\.\s/;

/** Службові позначки Ради навколо спірних фрагментів: «/*», «*\/», «/-», «-/». */
const EDITOR_MARKS = /^(?:\/\*|\/-)\s*|\s*(?:\*\/|-\/)$/g;

const HISTORY = /із змінами|в редакції|доповнено|виключен|втрати[вл]|внести неможливо/i;
const LEGAL_EFFECT = /^\{(?:У|Щодо застосування).*воєнного стану|визнано так(?:ою|ими?), що/i;

/**
 * Примітки у фігурних дужках бувають двох видів. Історія змін лише засмічує пошук,
 * а от «У період дії воєнного стану не застосовуються норми…» чи рішення
 * Конституційного Суду змінюють відповідь, тому вони мають лишитися в тексті.
 */
export function isAmendmentHistory(text: string): boolean {
  return /^\{[^}]*\}$/.test(text) && HISTORY.test(text) && !LEGAL_EFFECT.test(text);
}

export function parseLaw(paragraphs: Paragraph[]): ParsedLaw {
  const units: LawUnit[] = [];
  const removed: string[] = [];
  let chapter: { key: string; name: string; title: string; full: string } | null = null;
  let current: LawUnit | null = null;

  const open = (unit: Omit<LawUnit, "chapter" | "paragraphs" | "notes">): LawUnit => {
    const created = { ...unit, chapter: chapter?.full ?? null, paragraphs: [], notes: [] };
    units.push(created);
    return created;
  };

  for (const { text: raw, anchor } of paragraphs) {
    const text = raw.replace(EDITOR_MARKS, "");
    if (text === "") continue;

    const chapterMatch = text.match(CHAPTER);
    if (chapterMatch) {
      const kind = chapterMatch[1][0].toUpperCase() + chapterMatch[1].slice(1).toLowerCase();
      const number = chapterMatch[2];
      const name = `${kind} ${number}`;
      chapter = { key: number, name, title: chapterMatch[3], full: `${name}. ${chapterMatch[3]}` };
      current = null;
      continue;
    }

    if (FINAL_PROVISIONS.test(text)) {
      const name = text[0] + text.slice(1).toLowerCase();
      chapter = { key: "final", name, title: name, full: name };
      current = null;
      continue;
    }

    const removedMatch = text.replace(ARTICLE, "$2").match(REMOVED);
    if (removedMatch) {
      removed.push(removedMatch[1]);
      current = null;
      continue;
    }

    const articleMatch = text.match(ARTICLE);
    if (articleMatch) {
      const [, key, title] = articleMatch;
      current = open({ kind: "article", key, label: `Стаття ${key}`, title, anchor });
      continue;
    }

    if (isAmendmentHistory(text)) {
      current?.notes.push(text);
      continue;
    }

    // До першої глави чи статті йде шапка: назва та перелік змін. Абзаци без якоря — підпис президента.
    if ((!chapter && !current) || anchor === null) continue;

    // Розділ без статей (прикінцеві положення) ділимо за пунктами.
    const point = text.match(POINT)?.[1];
    if (chapter && (!current || (current.kind === "provision" && point))) {
      current = open({
        kind: "provision",
        key: point ? `${chapter.key}.${point}` : chapter.key,
        label: point ? `${chapter.name}, пункт ${point}` : chapter.name,
        title: chapter.title,
        anchor,
      });
    }
    current?.paragraphs.push(text);
  }

  assertUniqueKeys(units);
  return { units, removed };
}

function assertUniqueKeys(units: LawUnit[]) {
  const seen = new Set<string>();
  for (const { key } of units) {
    if (seen.has(key)) throw new Error(`Ключ «${key}» трапився двічі: структура сторінки змінилася.`);
    seen.add(key);
  }
}
