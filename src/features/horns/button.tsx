"use client";

import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  clampLevel,
  HOLD_DELAY_MS,
  HORN_WORDS,
  levelFromHold,
  MAX_HORN,
} from "@/domain/horns";
import type { PostView } from "@/domain/types";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/time";
import { useOnHide } from "@/lib/use-event";
import { heat } from "@/ui/heat";
import { HornsIcon } from "@/ui/icons";
import { HornMeter } from "./meter";
import { useHorns } from "./use-horns";

const LINGER_MS = 2400;

/**
 * メロイックを返すボタン。(ADR 0005)
 * 軽く押すと +1、押し続けると 11 まで上がる。矢印キーでも動く。
 */
export function HornButton({
  post,
  align = "start",
}: {
  post: PostView;
  align?: "start" | "end";
}) {
  const setLevel = useHorns(post);
  const { mine, total } = post.horns;
  const [open, setOpen] = useState(false);
  const hold = useRef<{ at: number; from: number; frame: number } | null>(null);
  const linger = useRef<ReturnType<typeof setTimeout>>(undefined);

  const stay = () => {
    setOpen(true);
    clearTimeout(linger.current);
    linger.current = setTimeout(() => setOpen(false), LINGER_MS);
  };
  const change = (level: number) => {
    const next = clampLevel(level);
    if (next === MAX_HORN && mine !== MAX_HORN) navigator.vibrate?.(30);
    setLevel(next);
    stay();
  };
  const release = () => {
    if (!hold.current) return null;
    cancelAnimationFrame(hold.current.frame);
    const { at, from } = hold.current;
    hold.current = null;
    return { elapsed: performance.now() - at, from };
  };
  useOnHide(() => {
    release();
    clearTimeout(linger.current);
    setOpen(false);
  });
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof globalThis.KeyboardEvent && event.key === "Escape")
        setOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = performance.now();
    const from = mine;
    const tick = () => {
      if (!hold.current) return;
      const elapsed = performance.now() - at;
      const level = levelFromHold(elapsed, from);
      if (elapsed >= HOLD_DELAY_MS) change(level);
      if (elapsed < HOLD_DELAY_MS || level < MAX_HORN) {
        hold.current.frame = requestAnimationFrame(tick);
      }
    };
    hold.current = { at, from, frame: requestAnimationFrame(tick) };
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowUp" || event.key === "ArrowRight") change(mine + 1);
    else if (event.key === "ArrowDown" || event.key === "ArrowLeft")
      change(mine - 1);
    else return;
    event.preventDefault();
  };

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`メロイックを返す。いま${mine}、全員の合計${total}`}
        className="tap -ml-1.5 flex h-9 touch-manipulation select-none items-center gap-1.5 rounded-control px-1.5 [-webkit-touch-callout:none] hover:bg-line"
        onPointerDown={onPointerDown}
        onPointerUp={() => {
          const held = release();
          if (held && held.elapsed < HOLD_DELAY_MS) change(held.from + 1);
        }}
        onPointerCancel={release}
        onContextMenu={(event) => event.preventDefault()}
        onClick={(event) => {
          // 指やマウスは pointerup で処理済み。キーボードと読み上げだけを拾う
          if (event.detail === 0) change(mine + 1);
        }}
        onKeyDown={onKeyDown}
      >
        <span
          className={cn(
            "transition-transform duration-150",
            open && mine > 0 && "-translate-y-0.5 -rotate-6 scale-110",
          )}
          style={{ color: mine > 0 ? heat(mine) : undefined }}
        >
          <HornsIcon size={26} filled={mine > 0} />
        </span>
        <span className="tabular font-bold text-15">{formatCount(total)}</span>
      </button>
      {open && (
        <div
          className={cn(
            "absolute bottom-full z-30 mb-2 w-66 rounded-pop bg-raised p-3 shadow-pop",
            align === "start" ? "-left-2" : "right-0",
          )}
          onPointerEnter={() => clearTimeout(linger.current)}
          onPointerLeave={stay}
        >
          <div className="mb-2 flex items-end gap-2">
            <span
              className="voice tabular w-12 text-40"
              style={{ color: heat(mine), fontStretch: "80%", fontWeight: 850 }}
            >
              {mine}
            </span>
            <span className="flex-1 pb-0.5 font-bold text-13">
              {HORN_WORDS[mine]}
            </span>
            {mine > 0 && (
              <button
                type="button"
                className="tap pb-0.5 text-13 text-ink-2 underline underline-offset-4 hover:text-ink"
                onClick={() => {
                  setLevel(0);
                  setOpen(false);
                }}
              >
                取り消す
              </button>
            )}
          </div>
          <HornMeter
            level={mine}
            onChange={change}
            label="メロイックの目盛り"
          />
        </div>
      )}
      <span role="status" className="sr-only">
        {open ? `${mine}、${HORN_WORDS[mine]}` : ""}
      </span>
    </div>
  );
}
