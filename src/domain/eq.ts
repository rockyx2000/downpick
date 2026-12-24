import { FAMILIES, FAMILY_SLUGS, type FamilySlug } from "./families";
import { GENRES, getGenre } from "./genres";

/** フィードEQ。11のファミリーそれぞれを 0〜11 で上げ下げする。0 はミュート。(ADR 0006) */
export type EqLevels = Record<FamilySlug, number>;

const fill = (level: (f: (typeof FAMILIES)[number]) => number): EqLevels =>
  Object.fromEntries(
    FAMILIES.map((f) => [
      f.slug,
      Math.min(11, Math.max(0, Math.round(level(f)))),
    ]),
  ) as EqLevels;

export const FLAT_EQ: EqLevels = fill(() => 6);

/** 好きなジャンルから、その人の出発点になるEQを作る。 */
export function eqFromGenres(slugs: readonly string[]): EqLevels {
  if (slugs.length === 0) return FLAT_EQ;
  const counts = new Map<FamilySlug, number>();
  for (const slug of slugs) {
    const { family } = getGenre(slug);
    counts.set(family, (counts.get(family) ?? 0) + 1);
  }
  // 好きな系統は上げるが、知らない音に出会う余地として他も 4 は残す
  return fill((f) => {
    const count = counts.get(f.slug) ?? 0;
    return count === 0 ? 4 : Math.min(11, 8 + count);
  });
}

/** 2005年以降に生まれたジャンルが多い系統ほど高い。 */
const recentShare = new Map(
  FAMILIES.map((f) => {
    const list = GENRES.filter((g) => g.family === f.slug);
    const recent = list.filter((g) => g.year >= 2005).length;
    return [f.slug, recent / list.length];
  }),
);

export const EQ_PRESETS = [
  { key: "flat", label: "フラット", levels: FLAT_EQ },
  { key: "fast", label: "速いやつ", levels: fill((f) => f.speed * 1.1) },
  {
    key: "slow",
    label: "遅いやつ",
    levels: fill((f) => (10 - f.speed) * 1.1),
  },
  {
    key: "new",
    label: "新しめ",
    levels: fill((f) => 3 + (recentShare.get(f.slug) ?? 0) * 14),
  },
] as const;

export const isSameEq = (a: EqLevels, b: EqLevels): boolean =>
  FAMILY_SLUGS.every((slug) => a[slug] === b[slug]);
