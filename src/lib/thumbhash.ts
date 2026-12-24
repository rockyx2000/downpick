import { thumbHashToRGBA } from "thumbhash";

const STOPS = 4;

/**
 * 読み込み中に見せる色。
 * thumbhash を画像に戻すと1枚で約5KBになるので、横の帯ごとの平均色だけを取り出し、
 * 200バイトほどのグラデーションにする。
 */
export function placeholder(hash: string | null): string | undefined {
  if (!hash) return undefined;
  const bytes = Uint8Array.from(atob(hash), (c) => c.charCodeAt(0));
  const { w, h, rgba } = thumbHashToRGBA(bytes);
  const colors = Array.from({ length: STOPS }, (_, band) => {
    const from = Math.floor((band * h) / STOPS);
    const to = Math.max(from + 1, Math.floor(((band + 1) * h) / STOPS));
    const sum = [0, 0, 0];
    for (let i = from * w * 4; i < to * w * 4; i += 4) {
      sum[0] += rgba[i];
      sum[1] += rgba[i + 1];
      sum[2] += rgba[i + 2];
    }
    const n = (to - from) * w;
    return `rgb(${sum.map((v) => Math.round(v / n)).join(" ")})`;
  });
  return `linear-gradient(${colors.join(",")})`;
}
