import Link from "next/link";
import type { CSSProperties } from "react";
import { familyBySlug } from "@/domain/families";
import { getGenre } from "@/domain/genres";
import { familyVoice, genreVoice, type Voice } from "@/domain/voice";
import { cn } from "@/lib/cn";

/** 13px 前後では字幅の差が大きすぎると読めないので、声の振れ幅を抑える。 */
const hushed = ({ wdth, wght }: Voice): Voice => ({
  wdth: Math.round(100 + (wdth - 100) * 0.5),
  wght: Math.round(620 + (wght - 620) * 0.6),
});

export const voiceStyle = (voice: Voice): CSSProperties =>
  ({ "--wdth": `${voice.wdth}%`, "--wght": voice.wght }) as CSSProperties;

/** ジャンル名を、そのジャンルの声で書く。遅いほど幅広く、重いほど太い。 */
export function GenreName({
  slug,
  className,
  style,
  small = false,
}: {
  slug: string;
  className?: string;
  style?: CSSProperties;
  /** 本文より小さい文字で使うとき */
  small?: boolean;
}) {
  const genre = getGenre(slug);
  const voice = genreVoice(genre);
  return (
    <span
      lang="en"
      className={cn("voice", className)}
      style={{ ...voiceStyle(small ? hushed(voice) : voice), ...style }}
    >
      {genre.name}
    </span>
  );
}

export function GenreLink({
  slug,
  className,
}: {
  slug: string;
  className?: string;
}) {
  return (
    <Link
      href={`/genres/${slug}`}
      className={cn(
        "tap decoration-2 underline-offset-4 hover:underline",
        className,
      )}
    >
      <GenreName slug={slug} />
    </Link>
  );
}

export function FamilyName({
  slug,
  className,
  small = false,
}: {
  slug: string;
  className?: string;
  small?: boolean;
}) {
  const family = familyBySlug.get(slug);
  if (!family) return null;
  const voice = familyVoice(family);
  return (
    <span
      lang="en"
      className={cn("voice", className)}
      style={voiceStyle(small ? hushed(voice) : voice)}
    >
      {family.name}
    </span>
  );
}
