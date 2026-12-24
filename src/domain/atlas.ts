import { FAMILIES, type Family } from "./families";
import { GENRES, type Genre, getGenre, lineage } from "./genres";
import { estimateWidth, genreVoice } from "./voice";

/** 系統図の寸法(px)。横が年、縦が系統(上ほど遅い)。 */
export const ATLAS = {
  firstYear: 1969,
  lastYear: 2028,
  yearWidth: 30,
  rowHeight: 31,
  headHeight: 46,
  laneGap: 14,
  fontSize: 17,
  /** 点の中心から文字までの距離 */
  labelOffset: 11,
  gap: 16,
  left: 20,
  right: 170,
} as const;

export type AtlasNode = { genre: Genre; x: number; y: number; rank: number };
export type AtlasLane = {
  family: Family;
  rank: number;
  y: number;
  height: number;
};
export type AtlasEdge = {
  key: string;
  from: AtlasNode;
  to: AtlasNode;
};

export const yearX = (year: number): number =>
  ATLAS.left + (year - ATLAS.firstYear) * ATLAS.yearWidth;

export const labelPx = (genre: Genre): number =>
  estimateWidth(genre.name, genreVoice(genre)) * ATLAS.fontSize;

/**
 * 系統ごとの帯に、年の順で左から置いていく。
 * 前の名前とぶつかるときは、空いている次の行に落とす。
 */
function layout() {
  const nodes: AtlasNode[] = [];
  const lanes: AtlasLane[] = [];
  let top = 0;
  FAMILIES.forEach((family, i) => {
    const rank = i + 1;
    const ends: number[] = [];
    const members = GENRES.filter((g) => g.family === family.slug).sort(
      (a, b) => a.year - b.year || a.name.localeCompare(b.name),
    );
    for (const genre of members) {
      const x = yearX(genre.year);
      const free = ends.findIndex((end) => end + ATLAS.gap <= x);
      const row = free === -1 ? ends.length : free;
      ends[row] = x + ATLAS.labelOffset + labelPx(genre);
      nodes.push({
        genre,
        x,
        y: top + ATLAS.headHeight + (row + 0.5) * ATLAS.rowHeight,
        rank,
      });
    }
    const height =
      ATLAS.headHeight + ends.length * ATLAS.rowHeight + ATLAS.laneGap;
    lanes.push({ family, rank, y: top, height });
    top += height;
  });
  const at = new Map(nodes.map((n) => [n.genre.slug, n]));
  const edges: AtlasEdge[] = nodes.flatMap((to) =>
    to.genre.parents.flatMap((parent) => {
      const from = at.get(parent);
      return from ? [{ key: `${parent}>${to.genre.slug}`, from, to }] : [];
    }),
  );
  return {
    nodes,
    lanes,
    edges,
    width: yearX(ATLAS.lastYear) + ATLAS.right,
    height: top,
  };
}

export const atlas = layout();

export const DECADES = [1970, 1980, 1990, 2000, 2010, 2020] as const;

/** 光らせる範囲。源流までの先祖と、直接の子。 */
export function family(slug: string): Set<string> {
  const related = lineage(slug);
  for (const child of getGenre(slug).children) related.add(child);
  return related;
}
