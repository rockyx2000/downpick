"use client";

import { type KeyboardEvent, type PointerEvent, useRef } from "react";
import { EQ_PRESETS, type EqLevels, eqFromGenres, isSameEq } from "@/domain/eq";
import { FAMILIES, type FamilySlug } from "@/domain/families";
import { cn } from "@/lib/cn";
import { FamilyName } from "@/ui/genre-name";
import { heat } from "@/ui/heat";
import { useEq } from "./use-eq";

const STEPS = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] as const;

/**
 * フィードEQ。11のファミリーを 0〜11 で上げ下げする。(ADR 0006)
 * 横になぞると、グラフィックイコライザーのように一筆で山を描ける。
 */
export function EqPanel({
  initial,
  genres,
  className,
}: {
  initial: EqLevels;
  /** 「自分の耳」のもとになる、好きなジャンル */
  genres: readonly string[];
  className?: string;
}) {
  const { levels, update } = useEq(initial);
  const board = useRef<HTMLDivElement>(null);

  const set = (slug: FamilySlug, level: number) =>
    update((now) => ({ ...now, [slug]: Math.min(11, Math.max(0, level)) }));
  const draw = (event: PointerEvent) => {
    const box = board.current?.getBoundingClientRect();
    if (!box) return;
    const column = Math.floor(((event.clientX - box.left) / box.width) * 11);
    const family = FAMILIES[Math.min(10, Math.max(0, column))];
    const ratio = 1 - (event.clientY - box.top) / box.height;
    set(family.slug, Math.ceil(ratio * 11));
  };
  const onKeyDown = (event: KeyboardEvent, slug: FamilySlug) => {
    const level = levels[slug];
    if (event.key === "ArrowUp") set(slug, level + 1);
    else if (event.key === "ArrowDown") set(slug, level - 1);
    else if (event.key === "Home") set(slug, 0);
    else if (event.key === "End") set(slug, 11);
    else return;
    event.preventDefault();
  };
  const presets = [
    EQ_PRESETS[0],
    { key: "ears", label: "自分の耳", levels: eqFromGenres(genres) },
    ...EQ_PRESETS.slice(1),
  ];

  return (
    <section aria-label="フィードEQ" className={className}>
      <div className="mb-1 grid grid-cols-11 gap-1">
        {FAMILIES.map(({ slug }) => (
          <span
            key={slug}
            aria-hidden="true"
            className="tabular text-center font-bold text-12"
            style={{ color: heat(levels[slug]) }}
          >
            {levels[slug]}
          </span>
        ))}
      </div>
      <div
        ref={board}
        className="grid cursor-crosshair touch-none select-none grid-cols-11 gap-1"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          draw(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId))
            draw(event);
        }}
      >
        {FAMILIES.map((family) => (
          <div
            key={family.slug}
            role="slider"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label={`${family.name}(${family.ja})`}
            aria-valuemin={0}
            aria-valuemax={11}
            aria-valuenow={levels[family.slug]}
            aria-valuetext={
              levels[family.slug] === 0 ? "消音" : String(levels[family.slug])
            }
            onKeyDown={(event) => onKeyDown(event, family.slug)}
            className="grid gap-[3px] rounded-chip"
          >
            {STEPS.map((step) => (
              <span
                key={step}
                className="h-2.5 rounded-[2px] transition-colors duration-75"
                style={{
                  background:
                    step <= levels[family.slug] ? heat(step) : "var(--line)",
                }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-11 gap-1" aria-hidden="true">
        {FAMILIES.map(({ slug }) => (
          <span
            key={slug}
            className={cn(
              "flex h-14 items-center whitespace-nowrap text-13 [writing-mode:vertical-rl]",
              levels[slug] === 0 && "text-ink-3 line-through",
            )}
          >
            <FamilyName slug={slug} small />
          </span>
        ))}
      </div>
      <p aria-hidden="true" className="flex justify-between text-12 text-ink-3">
        <span>遅い</span>
        <span>速い</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-1">
        {presets.map((preset) => {
          const active = isSameEq(levels, preset.levels);
          return (
            <button
              key={preset.key}
              type="button"
              aria-pressed={active}
              onClick={() => update(() => preset.levels)}
              className={cn(
                "h-8 rounded-chip border px-2 text-12 transition-colors",
                active
                  ? "border-ink bg-ink font-bold text-ground"
                  : "border-line-strong hover:border-ink",
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** EQ の今の形だけを見せる小さな絵。押すとシートが開く。 */
export function EqGlyph({ levels }: { levels: EqLevels }) {
  return (
    <span aria-hidden="true" className="flex h-6 items-end gap-[3px]">
      {FAMILIES.map(({ slug }) => (
        <span
          key={slug}
          className="w-1.5 rounded-[1px]"
          style={{
            height: `${Math.max(8, (levels[slug] / 11) * 100)}%`,
            background: heat(levels[slug]),
          }}
        />
      ))}
    </span>
  );
}
