import Link from "next/link";
import { getGenre } from "@/domain/genres";
import type { GigView } from "@/domain/types";
import { genreVoice, labelWidth, type Voice } from "@/domain/voice";
import { cn } from "@/lib/cn";
import { dateParts } from "@/lib/time";
import { voiceStyle } from "@/ui/genre-name";
import { Photo } from "@/ui/photo";

const bandVoice = (genres: readonly string[]): Voice =>
  genres[0] ? genreVoice(getGenre(genres[0])) : { wdth: 92, wght: 800 };

/** フライヤーがあれば画像を、なければ出演者の名前を組んで1枚にする。 */
export function GigPoster({
  gig,
  sizes,
  eager,
  className,
}: {
  gig: GigView;
  sizes: string;
  eager?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "block aspect-[1080/1528] overflow-hidden rounded-media",
        className,
      )}
    >
      {gig.poster ? (
        <Photo media={gig.poster} sizes={sizes} eager={eager} />
      ) : (
        <TypePoster gig={gig} />
      )}
    </span>
  );
}

function TypePoster({ gig }: { gig: GigView }) {
  const { month, day, weekday } = dateParts(gig.startsAt);
  const bands = gig.bands.slice(0, 7);
  return (
    <span className="@container flex size-full flex-col bg-ink p-[7%] text-ground">
      <span className="flex items-start justify-between leading-none">
        <span
          className="voice tabular text-[17cqw]"
          style={{ fontStretch: "76%", fontWeight: 860 }}
        >
          {month}.{day}
        </span>
        <span className="mt-[1cqw] text-[5cqw]">{weekday}</span>
      </span>
      <span className="mt-auto flex flex-col gap-[2.2cqw]">
        {bands.map((band) => {
          const voice = bandVoice(band.genres);
          return (
            <span
              key={band.id}
              className="voice block whitespace-nowrap"
              style={{
                ...voiceStyle(voice),
                fontSize: `${Math.min(24, 84 / labelWidth(band.name, voice)).toFixed(2)}cqw`,
              }}
            >
              {band.name}
            </span>
          );
        })}
      </span>
      <span className="mt-[6cqw] block text-[4.4cqw] leading-snug">
        {gig.title}
        <br />
        {gig.venue}({gig.area})
      </span>
    </span>
  );
}

export function GigBill({ gig }: { gig: GigView }) {
  return (
    <ul className="@container flex flex-col gap-[2cqw]">
      {gig.bands.map((band, i) => {
        const voice = bandVoice(band.genres);
        const fit = 96 / labelWidth(band.name, voice);
        // 先頭の3組は大きく、そのあとは少しずつ小さく
        const cap = i < 3 ? 4 - i * 0.6 : 2;
        return (
          <li key={band.id} className="leading-none">
            <Link
              href={`/bands/${band.slug}`}
              className="voice inline-block whitespace-nowrap decoration-[0.06em] underline-offset-[0.12em] hover:underline"
              style={{
                ...voiceStyle(voice),
                fontSize: `min(${fit.toFixed(2)}cqw, ${cap}rem)`,
              }}
            >
              {band.name}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
