import * as cheerio from "cheerio";

/** Абзац закону без HTML. `anchor` веде на це місце на сайті Ради (#n231). */
export interface Paragraph {
  text: string;
  anchor: string | null;
}

export interface LawPage {
  /** Дата редакції у форматі YYYY-MM-DD. */
  revisionDate: string;
  paragraphs: Paragraph[];
}

export const normalizeText = (text: string) => text.replace(/\s+/g, " ").trim();

/** Перетворює сторінку «Текст для друку» із zakon.rada.gov.ua на список абзаців. */
export function extractLawPage(html: Buffer): LawPage {
  // Буфер, а не рядок: кодування визначає сама сторінка, а не ми.
  const $ = cheerio.loadBuffer(html);

  const revision = $("title").text().match(/редакція від (\d{2})\.(\d{2})\.(\d{4})/);
  if (!revision) {
    throw new Error("Не знайшов дату редакції в <title>. Схоже, це не сторінка «Текст для друку».");
  }
  const [, day, month, year] = revision;

  const paragraphs = $("p")
    .toArray()
    .map((p) => ({
      text: normalizeText($(p).text()),
      anchor: $(p).find("a[name]").first().attr("name") ?? null,
    }))
    .filter((p) => p.text !== "");

  return { revisionDate: `${year}-${month}-${day}`, paragraphs };
}
