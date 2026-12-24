import type { CSSProperties } from "react";
import { genreBySlug, type Sound } from "@/domain/genres";
import type { VestPatch } from "@/domain/types";
import { genreVoice, labelWidth, type Voice } from "@/domain/voice";
import { cn } from "@/lib/cn";

/** パッチの配色。地の色と糸の色。 */
export const PATCH_COLORS = [
  { bg: "#14181b", fg: "#eef1f2", name: "黒" },
  { bg: "#e8e2d0", fg: "#1a1c1e", name: "生成り" },
  { bg: "#a3271e", fg: "#f6ead2", name: "赤" },
  { bg: "#c8982c", fg: "#17130a", name: "からし" },
  { bg: "#2b4a3a", fg: "#e8e3cb", name: "深緑" },
  { bg: "#26407f", fg: "#e1e9f5", name: "青" },
  { bg: "#673c83", fg: "#f1e7f7", name: "紫" },
  { bg: "#d8480f", fg: "#17110c", name: "橙" },
] as const;

export const PATCH_SHAPES = [
  { key: "strip", label: "ロゴ" },
  { key: "square", label: "四角" },
  { key: "round", label: "丸" },
  { key: "shield", label: "盾" },
  { key: "back", label: "背中" },
] as const;

type Shape = VestPatch["shape"];

/** 大きさ。単位は、Gジャンの幅に対する % */
const SIZE: Record<Shape, { w: number; h: number; text: number }> = {
  strip: { w: 0, h: 8.6, text: 0 },
  square: { w: 19, h: 19, text: 15.5 },
  round: { w: 20, h: 20, text: 14.5 },
  shield: { w: 19, h: 22.5, text: 15 },
  back: { w: 45, h: 41, text: 39 },
};
const NEUTRAL: Sound = {
  speed: 5,
  weight: 6,
  melody: 5,
  technique: 5,
  space: 5,
};

/** 幅に収まるよう、語の切れ目(日本語は字数)で1〜3行に分ける。 */
export function splitLabel(label: string, shape: Shape): string[] {
  if (shape === "strip") return [label];
  const words = label.split(" ");
  if (words.length > 1) {
    if (words.length <= 3) return words;
    const half = Math.ceil(words.length / 2);
    return [words.slice(0, half).join(" "), words.slice(half).join(" ")];
  }
  const chars = [...label];
  const japanese = /\p{Script=Han}|\p{Script=Katakana}/u.test(label);
  if (!japanese || chars.length <= 4) return [label];
  const half = Math.ceil(chars.length / 2);
  return [chars.slice(0, half).join(""), chars.slice(half).join("")];
}

/**
 * 背中のパッチに入る紋。5つの音の軸からそのまま線を引く。
 * 光条の数は速さ、線の太さは重さ、波の数は旋律、花弁の細かさは技巧、輪の間隔は空間。
 */
function Sigil({ sound }: { sound: Sound }) {
  const rays = 8 + sound.speed * 4;
  const petals = 3 + Math.round(sound.technique * 0.9);
  const rings = 1 + Math.round(sound.space / 4);
  const inner = 15 + sound.space * 0.8;
  return (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth={0.7 + sound.weight * 0.17}
      strokeLinecap="round"
    >
      {Array.from({ length: rays }, (_, i) => {
        const angle = (i / rays) * Math.PI * 2 - Math.PI / 2;
        const reach = i % 2 === 0 ? 48 : 40;
        const at = (r: number) =>
          `${(50 + Math.cos(angle) * r).toFixed(2)} ${(50 + Math.sin(angle) * r).toFixed(2)}`;
        // biome-ignore lint/suspicious/noArrayIndexKey: 角度だけで決まる固定の並び
        return <path key={i} d={`M${at(inner + 9)}L${at(reach)}`} />;
      })}
      {Array.from({ length: rings }, (_, i) => (
        <circle
          // biome-ignore lint/suspicious/noArrayIndexKey: 半径だけで決まる固定の並び
          key={i}
          cx={50}
          cy={50}
          r={inner + 4 - i * (1.6 + sound.space * 0.22)}
        />
      ))}
      {Array.from({ length: petals }, (_, i) => (
        <ellipse
          // biome-ignore lint/suspicious/noArrayIndexKey: 角度だけで決まる固定の並び
          key={i}
          cx={50}
          cy={50}
          rx={inner * 0.62}
          ry={2 + sound.melody * 0.45}
          transform={`rotate(${(i / petals) * 180} 50 50)`}
        />
      ))}
    </g>
  );
}

const CLIP: Partial<Record<Shape, string>> = {
  round: "circle(50%)",
  shield:
    "polygon(0 0,100% 0,100% 58%,94% 72%,80% 86%,50% 100%,20% 86%,6% 72%,0 58%)",
};

/** 1枚のパッチ。寸法はすべて cqw なので、Gジャンの大きさに合わせて伸び縮みする。 */
export function PatchArt({
  patch,
  className,
  style,
}: {
  patch: Pick<VestPatch, "label" | "genre" | "shape" | "color">;
  className?: string;
  style?: CSSProperties;
}) {
  const genre = patch.genre ? genreBySlug.get(patch.genre) : undefined;
  const voice: Voice = genre ? genreVoice(genre) : { wdth: 92, wght: 800 };
  const { bg, fg } = PATCH_COLORS[patch.color] ?? PATCH_COLORS[0];
  const lines = splitLabel(patch.label, patch.shape);
  const widest = Math.max(...lines.map((l) => labelWidth(l, voice)));
  const size = SIZE[patch.shape];
  const isBack = patch.shape === "back";
  const isStrip = patch.shape === "strip";
  // ロゴの帯は文字に合わせて伸び、ほかは決まった枠に文字を収める
  const font = isStrip
    ? Math.min(4.6, 30 / widest)
    : Math.min(isBack ? 9.5 : 6.5, size.text / widest);
  const width = isStrip ? widest * font + 5 : size.w;
  const clip = CLIP[patch.shape];
  // 紋は、文字を置いた残りの高さに収める
  const emblem = Math.max(8, size.h - lines.length * font * 1.08 - 7);

  return (
    <span
      className={cn(
        "relative block drop-shadow-[0_0.35cqw_0.3cqw_#0007]",
        className,
      )}
      style={{ width: `${width}cqw`, height: `${size.h}cqw`, ...style }}
    >
      <span
        className="absolute inset-0"
        style={{
          clipPath: clip,
          borderRadius: clip ? undefined : "0.7cqw",
          color: fg,
          backgroundColor: bg,
          // 刺繍の糸目
          backgroundImage:
            "repeating-linear-gradient(45deg,#fff1 0 1px,transparent 1px 3px)",
        }}
      >
        {/* 縁取り。同じ形を少しずつ小さく重ねて、線に見せる */}
        <span
          className="absolute"
          style={{
            inset: "0.8cqw",
            clipPath: clip,
            borderRadius: clip ? undefined : "0.35cqw",
            background: fg,
          }}
        />
        <span
          className="absolute"
          style={{
            inset: "1.1cqw",
            clipPath: clip,
            borderRadius: clip ? undefined : "0.2cqw",
            background: `repeating-linear-gradient(45deg,#fff1 0 1px,transparent 1px 3px), ${bg}`,
          }}
        />
        {isBack && (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute left-1/2 -translate-x-1/2"
            style={{ top: "2.6cqw", height: `${emblem.toFixed(2)}cqw` }}
          >
            <Sigil sound={genre?.sound ?? NEUTRAL} />
          </svg>
        )}
        <span
          className={cn(
            "voice absolute inset-0 flex flex-col items-center text-center",
            isBack ? "justify-end pb-[2.6cqw]" : "justify-center",
            patch.shape === "shield" && "pb-[18%]",
          )}
          style={
            {
              "--wdth": `${voice.wdth}%`,
              "--wght": voice.wght,
              fontSize: `${font.toFixed(2)}cqw`,
              lineHeight: 1.08,
            } as CSSProperties
          }
        >
          {lines.map((line) => (
            <span key={line} className="block whitespace-nowrap">
              {line}
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}
