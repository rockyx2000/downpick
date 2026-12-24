"use client";

import { Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import type { MediaView } from "@/domain/types";
import { mediaUrl } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useOnHide } from "@/lib/use-event";

/** 音を出すと決めたら、ほかの動画でもそのまま出す。 */
const useSound = create<{ on: boolean }>(() => ({ on: false }));

/** 画面に6割以上入ったら流れ、外れたら止まる動画。 */
export function Video({
  media,
  className,
  autoPlay = true,
}: {
  media: MediaView;
  className?: string;
  autoPlay?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const sound = useSound((s) => s.on);
  useOnHide(() => ref.current?.pause());

  useEffect(() => {
    const video = ref.current;
    if (!video || !autoPlay) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.6) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: [0, 0.6] },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [autoPlay]);

  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  };

  return (
    <div className={cn("relative size-full bg-black", className)}>
      <video
        ref={ref}
        src={mediaUrl(media.id)}
        aria-label={media.alt || "動画"}
        className="size-full object-contain"
        muted={!sound}
        loop
        playsInline
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onClick={toggle}
      />
      {!playing && (
        <button
          type="button"
          aria-label="再生"
          onClick={toggle}
          className="absolute inset-0 grid place-items-center text-white"
        >
          <span className="pick-mask grid h-[4.6rem] w-16 place-items-center bg-black/60 pb-2">
            <Play size={28} fill="currentColor" />
          </span>
        </button>
      )}
      <button
        type="button"
        aria-label={sound ? "音を消す" : "音を出す"}
        onClick={() => useSound.setState({ on: !sound })}
        className="tap absolute right-3 bottom-3 grid size-9 place-items-center rounded-control bg-black/60 text-white"
      >
        {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
      </button>
    </div>
  );
}
