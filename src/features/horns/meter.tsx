"use client";

import { type PointerEvent, useRef } from "react";
import { HORN_LEVELS, HORN_WORDS } from "@/domain/horns";
import { cn } from "@/lib/cn";
import { heat } from "@/ui/heat";

/**
 * 11段の目盛り。なぞって決められる。
 * 高さを段ごとに上げて、色が見分けられなくても量がわかるようにする。
 */
export function HornMeter({
  level,
  onChange,
  label,
  className,
}: {
  level: number;
  onChange: (level: number) => void;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const fromPointer = (event: PointerEvent) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const ratio = (event.clientX - box.left) / box.width;
    onChange(Math.min(11, Math.max(0, Math.ceil(ratio * 11))));
  };
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={11}
      aria-valuenow={level}
      aria-valuetext={`${level}、${HORN_WORDS[level]}`}
      className={cn(
        "flex h-10 cursor-pointer touch-none select-none items-end gap-[3px] rounded-chip",
        className,
      )}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        fromPointer(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          fromPointer(event);
        }
      }}
      onKeyDown={(event) => {
        const step =
          event.key === "ArrowRight" || event.key === "ArrowUp"
            ? 1
            : event.key === "ArrowLeft" || event.key === "ArrowDown"
              ? -1
              : 0;
        if (step !== 0) onChange(Math.min(11, Math.max(0, level + step)));
        else if (event.key === "Home") onChange(0);
        else if (event.key === "End") onChange(11);
        else return;
        event.preventDefault();
      }}
    >
      {HORN_LEVELS.map((step) => (
        <span
          key={step}
          className="min-w-0 flex-1 rounded-[2px] transition-colors duration-100"
          style={{
            height: `${30 + step * 6.36}%`,
            background: step <= level ? heat(step) : "var(--line-strong)",
          }}
        />
      ))}
    </div>
  );
}
