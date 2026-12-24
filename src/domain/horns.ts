/** メロイック。いいねの代わりに、熱量を 1〜11 で返す。(ADR 0005) */
export const MAX_HORN = 11;

export const HORN_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

/** 0 は「まだ返していない」。 */
export const HORN_WORDS: Record<number, string> = {
  0: "まだ静か",
  1: "うなずいた",
  2: "足でリズム",
  3: "首が動いた",
  4: "拳が上がった",
  5: "首を振った",
  6: "髪がほどけた",
  7: "叫んだ",
  8: "前へ出た",
  9: "首がもげた",
  10: "床が抜けた",
  11: "振り切れた",
};

export const clampLevel = (n: number): number =>
  Math.min(MAX_HORN, Math.max(0, Math.round(n)));

/** 長押しの経過時間から目盛りを求める。約1.1秒で11まで上がる。 */
export const HOLD_DELAY_MS = 220;
export const HOLD_STEP_MS = 100;
export function levelFromHold(elapsedMs: number, from: number): number {
  if (elapsedMs < HOLD_DELAY_MS) return from;
  const steps = 1 + Math.floor((elapsedMs - HOLD_DELAY_MS) / HOLD_STEP_MS);
  return clampLevel(from + steps);
}
