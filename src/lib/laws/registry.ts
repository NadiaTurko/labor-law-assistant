export interface LawSource {
  /** Короткий ідентифікатор для назв файлів і CLI. */
  slug: string;
  /** Ідентифікатор документа на zakon.rada.gov.ua. */
  radaId: string;
  number: string;
  title: string;
}

export const LAWS: Record<string, LawSource> = {
  kzpp: {
    slug: "kzpp",
    radaId: "322-08",
    number: "322-VIII",
    title: "Кодекс законів про працю України",
  },
  "martial-law": {
    slug: "martial-law",
    radaId: "2136-20",
    number: "2136-IX",
    title: "Закон «Про організацію трудових відносин в умовах воєнного стану»",
  },
};

export function getLaw(slug: string): LawSource {
  const law = LAWS[slug];
  if (!law) {
    throw new Error(`Невідомий закон «${slug}». Доступні: ${Object.keys(LAWS).join(", ")}`);
  }
  return law;
}

export const lawUrl = (law: LawSource) => `https://zakon.rada.gov.ua/laws/show/${law.radaId}`;
export const lawPrintUrl = (law: LawSource) => `${lawUrl(law)}/print`;
