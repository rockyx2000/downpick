import { type FamilySlug, familyRank } from "./families";
import { GENRE_ROWS } from "./genre-data";

export const SOUND_AXES = [
  { key: "speed", label: "速さ" },
  { key: "weight", label: "重さ" },
  { key: "melody", label: "旋律" },
  { key: "technique", label: "技巧" },
  { key: "space", label: "空間" },
] as const;

export type SoundAxis = (typeof SOUND_AXES)[number]["key"];
export type Sound = Record<SoundAxis, number>;

export type Genre = {
  slug: string;
  name: string;
  ja: string;
  family: FamilySlug;
  year: number;
  parents: readonly string[];
  children: readonly string[];
  sound: Sound;
  about: string;
  bands: readonly string[];
};

const childrenOf = new Map<string, string[]>();
for (const [slug, , , , , parents] of GENRE_ROWS) {
  for (const parent of parents) {
    const list = childrenOf.get(parent) ?? [];
    list.push(slug);
    childrenOf.set(parent, list);
  }
}

export const GENRES: readonly Genre[] = GENRE_ROWS.map(
  ([slug, name, ja, family, year, parents, sound, about, bands]) => ({
    slug,
    name,
    ja,
    family,
    year,
    parents,
    children: childrenOf.get(slug) ?? [],
    sound: {
      speed: sound[0],
      weight: sound[1],
      melody: sound[2],
      technique: sound[3],
      space: sound[4],
    },
    about,
    bands,
  }),
);

export const genreBySlug = new Map(GENRES.map((g) => [g.slug, g]));

export function getGenre(slug: string): Genre {
  const genre = genreBySlug.get(slug);
  if (!genre) throw new Error(`未登録のジャンルです: ${slug}`);
  return genre;
}

export const isGenreSlug = (slug: string): boolean => genreBySlug.has(slug);

/** 音の近さ。0(正反対)〜1(同じ)。5軸空間の距離から求める。 */
export function soundSimilarity(a: Sound, b: Sound): number {
  const squared = SOUND_AXES.reduce(
    (sum, { key }) => sum + (a[key] - b[key]) ** 2,
    0,
  );
  return 1 - Math.sqrt(squared / (SOUND_AXES.length * 100));
}

/** 音が近い順。系統が離れていても、鳴りが似ていれば上に来る。 */
export function similarGenres(slug: string, limit = 6): Genre[] {
  const base = getGenre(slug);
  return GENRES.filter((g) => g.slug !== slug)
    .map((g) => ({ g, s: soundSimilarity(base.sound, g.sound) }))
    .sort((a, b) => b.s - a.s || a.g.year - b.g.year)
    .slice(0, limit)
    .map(({ g }) => g);
}

/** 源流までの系譜をすべてたどる(自分自身を含む)。 */
export function lineage(slug: string): Set<string> {
  const seen = new Set<string>();
  const walk = (s: string) => {
    if (seen.has(s)) return;
    seen.add(s);
    for (const parent of getGenre(s).parents) walk(parent);
  };
  walk(slug);
  return seen;
}

/** 検索用の正規化。大文字小文字、全角半角、カタカナひらがな、記号の揺れを吸収する。 */
export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s・'’\-_./()]+/g, "");
}

export function searchGenres(query: string, limit = 20): Genre[] {
  const q = normalize(query);
  if (!q) return [];
  return GENRES.map((g) => {
    const name = normalize(g.name);
    const ja = normalize(g.ja);
    const score =
      name === q || ja === q
        ? 4
        : name.startsWith(q) || ja.startsWith(q)
          ? 3
          : name.includes(q) || ja.includes(q)
            ? 2
            : g.bands.some((b) => normalize(b).includes(q))
              ? 1
              : 0;
    return { g, score };
  })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.g.year - b.g.year)
    .slice(0, limit)
    .map((r) => r.g);
}

export const genreRank = (g: Genre): number => familyRank(g.family);
