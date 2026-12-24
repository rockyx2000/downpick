"use client";

import Link from "next/link";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import {
  ATLAS,
  type AtlasEdge,
  atlas,
  DECADES,
  family as relatives,
  yearX,
} from "@/domain/atlas";
import { searchGenres } from "@/domain/genres";
import { cn } from "@/lib/cn";
import { FamilyName, GenreName } from "@/ui/genre-name";
import { heat } from "@/ui/heat";
import { GenreSearchField } from "./genre-wall";

const curve = ({ from, to }: AtlasEdge): string => {
  const middle = (from.x + to.x) / 2;
  return `M${from.x} ${from.y}C${middle} ${from.y} ${middle} ${to.y} ${to.x} ${to.y}`;
};

const reveal = (slug: string) =>
  document
    .getElementById(`atlas-${slug}`)
    ?.scrollIntoView({ block: "center", inline: "center" });

/** 帯は1つおきに地の色を変える。 */
const laneColor = (rank: number): string =>
  rank % 2 === 1 ? "bg-surface" : "bg-ground";
/** 名前の縁取りの色。系統の線が文字の上を横切って見えないよう、帯の色で囲む。 */
const haloColor = (rank: number): string =>
  rank % 2 === 1 ? "var(--surface)" : "var(--ground)";

/**
 * 88のジャンルの系統図。横は生まれた年、縦は系統で、上ほど遅く下ほど速い。
 * 名前に触れると、源流までの道すじと、そこから生まれた子が光る。
 */
export function Atlas({ focus }: { focus: string | null }) {
  const [query, setQuery] = useState("");
  const [pointed, setPointed] = useState<string | null>(null);
  const scroller = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);

  const matches = query.trim() ? searchGenres(query, 88) : [];
  const found = query.trim() ? new Set(matches.map((g) => g.slug)) : null;
  const best = matches[0]?.slug;
  const center = pointed ?? (found ? null : focus);
  const lit = center ? relatives(center) : found;

  useEffect(() => {
    if (focus) {
      reveal(focus);
      return;
    }
    // 狭い画面だと、最初の十数年には名前がほとんど入らない。いちばん上の帯の最初の名前まで送っておく
    const box = scroller.current;
    const first = atlas.nodes
      .filter((n) => n.rank === atlas.lanes[0].rank)
      .sort((a, b) => a.x - b.x)[0];
    if (box && first.x > box.clientWidth / 2) box.scrollLeft = first.x - 24;
  }, [focus]);
  // 入力中は横だけを合わせる。縦まで動かすと、打っている欄が画面の外へ出てしまう
  useEffect(() => {
    const node = atlas.nodes.find((n) => n.genre.slug === best);
    const box = scroller.current;
    if (node && box) {
      box.scrollTo({ left: node.x - box.clientWidth / 3, behavior: "smooth" });
    }
  }, [best]);

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    const onLink = (event.target as Element).closest("a");
    if (event.pointerType !== "mouse" || event.button !== 0 || onLink) return;
    drag.current = {
      x: event.clientX,
      left: event.currentTarget.scrollLeft,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  return (
    <>
      <form
        className="mb-5 max-w-sm px-4 sm:px-0"
        onSubmit={(event) => {
          event.preventDefault();
          if (best) reveal(best);
        }}
      >
        <GenreSearchField value={query} onChange={setQuery} />
        <p aria-live="polite" className="mt-1.5 h-5 text-13 text-ink-2">
          {found &&
            (found.size > 0
              ? `${found.size}件が光っています`
              : "見つかりません。別の書き方か、バンド名で試してください。")}
        </p>
      </form>
      <section
        ref={scroller}
        aria-label="系統図。左右に動かせます"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: 矢印キーで左右に動かせるように、焦点を受け取る
        tabIndex={0}
        onPointerDown={startDrag}
        onPointerMove={(event) => {
          if (!drag.current) return;
          event.currentTarget.scrollLeft =
            drag.current.left - (event.clientX - drag.current.x);
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        className="cursor-grab overflow-x-auto overscroll-x-contain pb-4 active:cursor-grabbing"
      >
        <div
          className="relative"
          style={{ width: atlas.width, height: atlas.height }}
        >
          {atlas.lanes.map((lane) => (
            <div
              key={lane.family.slug}
              className={cn("absolute inset-x-0", laneColor(lane.rank))}
              style={{ top: lane.y, height: lane.height }}
            />
          ))}
          <svg
            aria-hidden="true"
            width={atlas.width}
            height={atlas.height}
            className="absolute inset-0"
          >
            {DECADES.map((year) => (
              <line
                key={year}
                x1={yearX(year)}
                x2={yearX(year)}
                y1={0}
                y2={atlas.height}
                stroke="var(--line)"
              />
            ))}
            {atlas.edges.map((edge) => {
              const on =
                lit?.has(edge.from.genre.slug) && lit.has(edge.to.genre.slug);
              return (
                <path
                  key={edge.key}
                  d={curve(edge)}
                  fill="none"
                  stroke={heat(edge.to.rank)}
                  strokeWidth={on ? 2.75 : 1.25}
                  opacity={on ? 1 : lit ? 0.07 : 0.38}
                  className="transition-opacity"
                />
              );
            })}
          </svg>
          {atlas.lanes.map((lane) =>
            DECADES.map((year) => (
              <span
                key={`${lane.rank}-${year}`}
                aria-hidden="true"
                className="tabular absolute px-1.5 text-12 text-ink-3"
                style={{ left: yearX(year), top: lane.y + 17 }}
              >
                {year}
              </span>
            )),
          )}
          {atlas.lanes.map((lane) => (
            <div
              key={lane.family.slug}
              className="pointer-events-none absolute inset-x-0"
              style={{ top: lane.y }}
            >
              {/* 横に動かしても系統の名前は左端に残る。年と重なるので帯と同じ色を敷く */}
              <h2
                className={cn(
                  "sticky left-0 z-10 flex w-fit items-baseline gap-2.5 rounded-chip py-2.5 pr-3 pl-4 text-21",
                  laneColor(lane.rank),
                )}
              >
                <FamilyName slug={lane.family.slug} />
                <span className="text-13 text-ink-2 leading-none">
                  {lane.family.ja}
                </span>
              </h2>
            </div>
          ))}
          <ul>
            {atlas.nodes.map(({ genre, x, y, rank }) => (
              <li key={genre.slug}>
                <Link
                  id={`atlas-${genre.slug}`}
                  href={`/genres/${genre.slug}`}
                  draggable={false}
                  onPointerEnter={() => setPointed(genre.slug)}
                  onPointerLeave={() => setPointed(null)}
                  onFocus={() => setPointed(genre.slug)}
                  onBlur={() => setPointed(null)}
                  className={cn(
                    "absolute flex h-7 -translate-y-1/2 items-center whitespace-nowrap rounded-chip pr-1.5 transition-opacity",
                    lit && !lit.has(genre.slug) && "opacity-25",
                    center === genre.slug && "bg-ink text-ground",
                  )}
                  style={{ left: x - 7, top: y, fontSize: ATLAS.fontSize }}
                >
                  <span
                    aria-hidden="true"
                    className="pick-mask mx-[2.5px] h-[11px] w-[9px] shrink-0"
                    style={{ background: heat(rank) }}
                  />
                  <GenreName
                    slug={genre.slug}
                    className="ml-1 [paint-order:stroke_fill]"
                    style={{
                      WebkitTextStroke:
                        center === genre.slug
                          ? undefined
                          : `5px ${haloColor(rank)}`,
                    }}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
