"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { type PointerEvent, useRef, useState } from "react";
import type { MediaView } from "@/domain/types";
import { cn } from "@/lib/cn";
import { HornsIcon } from "@/ui/icons";
import { Photo } from "@/ui/photo";
import { Video } from "@/ui/video";

const SIZES = "(min-width: 48rem) 600px, 100vw";
const DOUBLE_TAP_MS = 300;

/** 縦長すぎる写真だけ少し切る。それ以外は元の比率のまま見せる。 */
const ratioOf = (media: MediaView): number =>
  Math.max(0.72, (media.width ?? 4) / (media.height ?? 5));

export function Carousel({
  media,
  eager,
  onDoubleTap,
}: {
  media: MediaView[];
  eager?: boolean;
  onDoubleTap: () => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const lastTap = useRef({ at: 0, x: 0, y: 0 });
  const [burst, setBurst] = useState(0);
  const ratio = Math.min(...media.map(ratioOf));

  const go = (next: number) =>
    track.current?.scrollTo({
      left: next * track.current.clientWidth,
      behavior: "smooth",
    });
  const onPointerUp = (event: PointerEvent) => {
    if ((event.target as Element).closest("button")) return;
    const { at, x, y } = lastTap.current;
    const now = event.timeStamp;
    const near = Math.hypot(event.clientX - x, event.clientY - y) < 40;
    if (now - at < DOUBLE_TAP_MS && near) {
      lastTap.current.at = 0;
      setBurst((n) => n + 1);
      onDoubleTap();
    } else {
      lastTap.current = { at: now, x: event.clientX, y: event.clientY };
    }
  };

  return (
    <div className="group relative overflow-hidden sm:rounded-media">
      <div
        ref={track}
        className="no-scrollbar flex touch-manipulation snap-x snap-mandatory overflow-x-auto overscroll-x-contain bg-surface"
        style={{ aspectRatio: ratio }}
        onPointerUp={onPointerUp}
        onScroll={(event) => {
          const el = event.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {media.map((item, i) => (
          <div key={item.id} className="h-full w-full shrink-0 snap-center">
            {item.kind === "video" ? (
              <Video media={item} />
            ) : (
              <Photo
                media={item}
                sizes={SIZES}
                eager={eager && i === 0}
                className={
                  Math.abs(ratioOf(item) - ratio) > 0.02
                    ? "object-contain"
                    : undefined
                }
              />
            )}
          </div>
        ))}
      </div>
      {media.length > 1 && (
        <>
          <span className="tabular absolute top-3 right-3 rounded-chip bg-black/60 px-2 py-0.5 text-12 text-white">
            {index + 1}/{media.length}
          </span>
          <Arrow
            side="left"
            hidden={index === 0}
            onClick={() => go(index - 1)}
          />
          <Arrow
            side="right"
            hidden={index === media.length - 1}
            onClick={() => go(index + 1)}
          />
        </>
      )}
      {burst > 0 && (
        <span
          key={burst}
          aria-hidden="true"
          className="horn-burst pointer-events-none absolute inset-0 grid place-items-center text-[#ff6a2b]"
        >
          <HornsIcon
            size={150}
            filled
            style={{ "--ground": "#fff" } as never}
          />
        </span>
      )}
    </div>
  );
}

function Arrow({
  side,
  hidden,
  onClick,
}: {
  side: "left" | "right";
  hidden: boolean;
  onClick: () => void;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={side === "left" ? "前の写真" : "次の写真"}
      hidden={hidden}
      onClick={onClick}
      className={cn(
        "absolute top-1/2 hidden size-9 -translate-y-1/2 place-items-center rounded-control bg-black/60 text-white opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 md:grid [&[hidden]]:hidden",
        side === "left" ? "left-3" : "right-3",
      )}
    >
      <Icon size={22} />
    </button>
  );
}
