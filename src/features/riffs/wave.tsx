"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import type { RiffLayer } from "@/domain/types";
import { cn } from "@/lib/cn";
import { position, totalDuration, useRiffPlayer } from "./engine";

/** 波形の縦棒。1本のパスにまとめ、線の太さは引き伸ばしても変えない。 */
export const wavePath = (peaks: readonly number[]): string =>
  peaks
    .map((peak, i) => {
      const half = Math.max(1.5, peak * 0.48);
      return `M${i + 0.5} ${(50 - half).toFixed(1)}V${(50 + half).toFixed(1)}`;
    })
    .join("");

export function Wave({
  peaks,
  className,
  style,
}: {
  peaks: readonly number[];
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${peaks.length} 100`}
      preserveAspectRatio="none"
      className={cn("block", className)}
      style={style}
    >
      <path
        d={wavePath(peaks)}
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

type LaneLayer = Pick<
  RiffLayer,
  "mediaId" | "peaks" | "startMs" | "durationMs"
>;

function Rows({
  layers,
  total,
  rowClass,
}: {
  layers: readonly LaneLayer[];
  total: number;
  rowClass: string;
}) {
  return layers.map((layer) => (
    <div key={layer.mediaId} className={cn("relative", rowClass)}>
      <Wave
        peaks={layer.peaks}
        className="absolute inset-y-0 h-full"
        style={{
          left: `${(layer.startMs / total) * 100}%`,
          width: `${(layer.durationMs / total) * 100}%`,
        }}
      />
    </div>
  ));
}

/** 重なった層を、時間を揃えて縦に並べる。鳴ったところから濃くなる。 */
export function Lanes({
  riffId,
  layers,
  onSeek,
  rowClass = "h-12",
  className,
}: {
  riffId: string;
  layers: readonly LaneLayer[];
  onSeek?: (ms: number) => void;
  rowClass?: string;
  className?: string;
}) {
  const total = totalDuration(layers);
  const overlay = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const status = useRiffPlayer((s) =>
    s.riffId === riffId ? s.status : "idle",
  );

  useEffect(() => {
    let frame = 0;
    const paint = () => {
      const at = status === "idle" ? 0 : position();
      overlay.current?.style.setProperty("--p", `${(at / total) * 100}%`);
      if (range.current) range.current.value = String(Math.round(at));
      if (status === "playing") frame = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(frame);
  }, [status, total]);

  return (
    <div className={cn("relative", className)}>
      <div className="text-ink-3/55">
        <Rows layers={layers} total={total} rowClass={rowClass} />
      </div>
      <div
        ref={overlay}
        aria-hidden="true"
        className="absolute inset-0 text-ink [clip-path:inset(0_calc(100%-var(--p,0%))_0_0)]"
      >
        <Rows layers={layers} total={total} rowClass={rowClass} />
      </div>
      {onSeek && (
        <input
          ref={range}
          type="range"
          aria-label="再生位置"
          min={0}
          max={Math.round(total)}
          step={100}
          defaultValue={0}
          onChange={(event) => onSeek(Number(event.currentTarget.value))}
          className="absolute inset-0 size-full cursor-pointer opacity-0 focus-visible:opacity-25"
        />
      )}
    </div>
  );
}
