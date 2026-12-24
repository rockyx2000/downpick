import { getGenre, soundSimilarity } from "./genres";

const best = (from: readonly string[], to: readonly string[]): number =>
  from.reduce((sum, a) => {
    const sound = getGenre(a).sound;
    return (
      sum +
      Math.max(...to.map((b) => soundSimilarity(sound, getGenre(b).sound)))
    );
  }, 0) / from.length;

/**
 * 二人の「音の近さ」を 0〜11 で表す。
 * お互いの好きなジャンルに、相手側でいちばん近いものを当てて平均する。
 * ジャンル名が一致しなくても、鳴りが似ていれば近いと出る。
 */
export function closeness(
  mine: readonly string[],
  theirs: readonly string[],
): number | null {
  if (mine.length === 0 || theirs.length === 0) return null;
  const average = (best(mine, theirs) + best(theirs, mine)) / 2;
  const shared = mine.filter((g) => theirs.includes(g)).length;
  // 無関係な組み合わせでも 0.7 前後になるため、そこを 0 に引き伸ばす
  const stretched = Math.max(0, (average - 0.68) / 0.32);
  const bonus = Math.min(0.15, shared * 0.05);
  return Math.min(11, Math.round((stretched + bonus) * 11));
}
