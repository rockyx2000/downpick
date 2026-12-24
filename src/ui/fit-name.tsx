import type { CSSProperties } from "react";
import { getGenre } from "@/domain/genres";
import { genreVoice, labelWidth } from "@/domain/voice";
import { cn } from "@/lib/cn";
import { voiceStyle } from "./genre-name";

/**
 * 名前を1つ、枠の幅いっぱいに組む見出し。
 * 書体の幅はジャンルの速さで3倍近く変わるので、文字の大きさのほうを合わせる。
 */
export function FitName({
  text,
  genre,
  as: Tag = "h1",
  max = "8.5rem",
  className,
}: {
  text: string;
  /** 声を借りるジャンル */
  genre: string | null;
  as?: "h1" | "p" | "span";
  max?: string;
  className?: string;
}) {
  const voice = genre ? genreVoice(getGenre(genre)) : { wdth: 92, wght: 800 };
  const em = Math.max(1, labelWidth(text, voice));
  // 長い名前を1行に押し込むと小さくなりすぎるので、2行に折ったときの幅で合わせる
  const wraps = em > 13 && text.includes(" ");
  const width = wraps
    ? Math.max(...halves(text).map((line) => labelWidth(line, voice)))
    : em;
  return (
    <span className={cn("@container block", className)}>
      <Tag
        lang={/^[\x20-\x7e]+$/.test(text) ? "en" : undefined}
        className="voice text-balance py-[0.05em]"
        style={
          {
            ...voiceStyle(voice),
            fontSize: `min(${(97 / width).toFixed(2)}cqw, ${max})`,
          } as CSSProperties
        }
      >
        {text}
      </Tag>
    </span>
  );
}

function halves(text: string): string[] {
  const words = text.split(" ");
  let best = [text];
  let shortest = Number.POSITIVE_INFINITY;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const longest = Math.max(...pair.map((l) => l.length));
    if (longest < shortest) {
      shortest = longest;
      best = pair;
    }
  }
  return best;
}
