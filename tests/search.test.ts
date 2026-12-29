import { describe, expect, it } from "vitest";
import { fuse } from "../src/lib/search/fusion";
import type { SearchHit } from "../src/lib/search/hit";
import { toStems } from "../src/lib/search/keywords";

const hit = (chunkId: string) => ({ chunkId }) as SearchHit;
const ids = (hits: SearchHit[]) => hits.map((item) => item.chunkId);

describe("fuse", () => {
  it("піднімає фрагмент, який знайшли обидва пошуки", () => {
    expect(ids(fuse([["a", "b"].map(hit), ["c", "b"].map(hit)], 3))).toEqual(["b", "a", "c"]);
  });

  it("працює, коли один із пошуків нічого не дав", () => {
    expect(ids(fuse([["a", "b", "c"].map(hit), []], 2))).toEqual(["a", "b"]);
  });
});

describe("toStems", () => {
  it("зводить відмінки до спільного початку й відкидає службові слова", () => {
    expect(toStems("Чи відпустка за відпустки?")).toEqual(["відпус:*"]);
  });

  it("не чіпає числа та прибирає символи запитів Postgres", () => {
    expect(toStems("стаття 40 & (догана):*")).toEqual(["статт:*", "40", "доган:*"]);
  });
});
