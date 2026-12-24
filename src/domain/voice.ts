import type { Family } from "./families";
import type { Genre } from "./genres";

/**
 * ジャンルの「声」。速さを書体の幅に、重さを太さに写す。
 * 遅い音楽ほど字幅が広く、速い音楽ほど詰まる。(ADR 0017)
 *
 * Anybody の可変範囲: wdth 50〜150 / wght 100〜900
 */
export type Voice = { wdth: number; wght: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export function voiceFrom(speed: number, weight: number): Voice {
  return {
    wdth: Math.round(lerp(150, 50, clamp01(speed / 10))),
    // 軽いジャンルでも見出しとして読める太さを下限にする
    wght: Math.round(lerp(430, 900, clamp01(weight / 10))),
  };
}

export const genreVoice = (g: Genre): Voice =>
  voiceFrom(g.sound.speed, g.sound.weight);
export const familyVoice = (f: Family): Voice => voiceFrom(f.speed, f.weight);

/**
 * 文字幅の概算(em)。系統図の配置と、見出しを枠幅に合わせる計算に使う。
 * 係数は Anybody の実測値から求めたもの。
 */
export function estimateWidth(text: string, v: Voice): number {
  const t = (v.wdth - 50) / 100;
  const bold = (v.wght - 100) / 800;
  const perChar = lerp(0.36, 0.83, t) + bold * lerp(0.03, 0.09, t);
  return text.length * perChar;
}

const WIDE_CHAR =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー・、。]/u;

/** 日本語が混ざる名前の幅(em)。和字は LINE Seed JP の全角幅で数える。 */
export function labelWidth(text: string, voice: Voice): number {
  const chars = [...text];
  const wide = chars.filter((c) => WIDE_CHAR.test(c)).length;
  return wide + estimateWidth("x".repeat(chars.length - wide), voice);
}
