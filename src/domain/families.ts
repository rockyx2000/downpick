/**
 * 11のファミリー。並び順は「遅い → 速い」で、フィードEQのバンド、系統図の段、
 * 焼き色スケールの割り当てすべてがこの順番に従う。(ADR 0004 / 0006 / 0017)
 */
export const FAMILIES = [
  {
    slug: "doom",
    name: "Doom",
    ja: "ドゥーム / スラッジ",
    speed: 0.5,
    weight: 10,
  },
  { slug: "post", name: "Post", ja: "ポスト / ゲイズ", speed: 2, weight: 6 },
  {
    slug: "alt",
    name: "Alt",
    ja: "オルタナ / インダストリアル",
    speed: 3.5,
    weight: 7,
  },
  {
    slug: "prog",
    name: "Prog",
    ja: "プログレ / ジェント",
    speed: 5,
    weight: 6,
  },
  { slug: "heavy", name: "Heavy", ja: "正統派", speed: 5.5, weight: 5 },
  {
    slug: "core",
    name: "Core",
    ja: "メタルコア / デスコア",
    speed: 6,
    weight: 9,
  },
  {
    slug: "power",
    name: "Power",
    ja: "パワー / フォーク",
    speed: 7,
    weight: 4,
  },
  { slug: "thrash", name: "Thrash", ja: "スラッシュ", speed: 8, weight: 7 },
  { slug: "death", name: "Death", ja: "デス", speed: 8.5, weight: 9 },
  { slug: "black", name: "Black", ja: "ブラック", speed: 9, weight: 5 },
  { slug: "grind", name: "Grind", ja: "グラインド", speed: 10, weight: 10 },
] as const;

export type FamilySlug = (typeof FAMILIES)[number]["slug"];
export type Family = (typeof FAMILIES)[number];

export const FAMILY_SLUGS = FAMILIES.map((f) => f.slug) as [
  FamilySlug,
  ...FamilySlug[],
];

export const familyBySlug = new Map<string, Family>(
  FAMILIES.map((f) => [f.slug, f]),
);

/** 1〜11。焼き色スケールの段に対応する。 */
export const familyRank = (slug: FamilySlug): number =>
  FAMILIES.findIndex((f) => f.slug === slug) + 1;
