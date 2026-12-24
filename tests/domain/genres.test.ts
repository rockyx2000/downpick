import { describe, expect, test } from "vitest";
import { closeness } from "@/domain/closeness";
import { eqFromGenres, FLAT_EQ } from "@/domain/eq";
import { FAMILIES } from "@/domain/families";
import {
  GENRES,
  genreBySlug,
  isGenreSlug,
  lineage,
  searchGenres,
  similarGenres,
  soundSimilarity,
} from "@/domain/genres";

const found = (query: string) => searchGenres(query).map((g) => g.slug);

describe("ジャンルの台帳", () => {
  test("88ジャンル、11系統で、重なりがない", () => {
    expect(GENRES).toHaveLength(88);
    expect(new Set(GENRES.map((g) => g.slug)).size).toBe(88);
    expect(new Set(GENRES.map((g) => g.name)).size).toBe(88);
    expect(FAMILIES).toHaveLength(11);
    for (const { slug } of FAMILIES) {
      expect(GENRES.some((g) => g.family === slug)).toBe(true);
    }
  });

  test("源流はヘヴィメタルだけで、親は必ず子より古い", () => {
    const roots = GENRES.filter((g) => g.parents.length === 0);
    expect(roots.map((g) => g.slug)).toEqual(["heavy-metal"]);
    for (const genre of GENRES) {
      expect(lineage(genre.slug)).toContain("heavy-metal");
      for (const parent of genre.parents) {
        expect(genreBySlug.get(parent)?.year).toBeLessThanOrEqual(genre.year);
      }
    }
  });

  test("古典から新しいものまで入っている", () => {
    for (const slug of ["nwobhm", "thrash-metal", "black-metal", "grindcore"]) {
      expect(isGenreSlug(slug)).toBe(true);
    }
    for (const slug of ["thall", "blackgaze", "osdm-revival", "nu-metalcore"]) {
      expect(isGenreSlug(slug)).toBe(true);
    }
    expect(isGenreSlug("city-pop")).toBe(false);
  });

  test("どのジャンルにも説明、読み、代表バンド、0〜10の音の値がある", () => {
    for (const genre of GENRES) {
      expect(genre.ja).not.toBe("");
      expect(genre.about.length).toBeGreaterThan(5);
      expect(genre.bands.length).toBeGreaterThan(0);
      for (const value of Object.values(genre.sound)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(10);
      }
    }
  });
});

describe("ジャンルを探す", () => {
  test("英語、カタカナ、ひらがな、記号の揺れを気にしない", () => {
    expect(found("Djent")[0]).toBe("djent");
    expect(found("ジェント")[0]).toBe("djent");
    expect(found("じぇんと")[0]).toBe("djent");
    expect(found("death n roll")[0]).toBe("death-n-roll");
    expect(found("DEATH METAL")[0]).toBe("death-metal");
  });

  test("バンド名からも見つかる", () => {
    expect(found("Meshuggah")).toContain("djent");
    expect(found("vildhjarta")).toContain("thall");
  });

  test("空や無関係な言葉では何も出ない", () => {
    expect(found("  ")).toEqual([]);
    expect(found("ボサノバ")).toEqual([]);
  });
});

describe("音の近さ", () => {
  test("同じ音なら1、離れるほど小さい", () => {
    const sound = (slug: string) => {
      const genre = genreBySlug.get(slug);
      if (!genre) throw new Error(slug);
      return genre.sound;
    };
    const near = soundSimilarity(sound("death-metal"), sound("deathgrind"));
    const far = soundSimilarity(sound("funeral-doom"), sound("power-metal"));
    expect(soundSimilarity(sound("djent"), sound("djent"))).toBe(1);
    expect(near).toBeGreaterThan(far);
  });

  test("近いジャンルに自分自身は出ない", () => {
    const near = similarGenres("blackgaze", 8).map((g) => g.slug);
    expect(near).toHaveLength(8);
    expect(near).not.toContain("blackgaze");
  });

  test("二人の近さは向きによらず0〜11で、同じ好みなら11", () => {
    const a = ["death-metal", "grindcore"];
    const b = ["funeral-doom", "drone-metal"];
    expect(closeness(a, a)).toBe(11);
    expect(closeness(a, b)).toBe(closeness(b, a));
    expect(closeness(a, b)).toBeLessThan(6);
    expect(closeness([], a)).toBeNull();
  });
});

describe("最初のEQ", () => {
  test("好きな系統は上がり、ほかも消えない", () => {
    const eq = eqFromGenres(["death-metal", "slam", "djent"]);
    expect(eq.death).toBe(10);
    expect(eq.prog).toBe(9);
    expect(eq.black).toBe(4);
    expect(eqFromGenres([])).toEqual(FLAT_EQ);
  });
});
