"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { type ComposerStart, PostComposer } from "./post-composer";
import { StoryComposer } from "./story-composer";

const TYPES = [
  { key: "media", label: "写真・動画" },
  { key: "riff", label: "リフ" },
  { key: "story", label: "ストーリー" },
] as const;
export type NewType = (typeof TYPES)[number]["key"];

export function NewPost({
  initialType,
  start,
}: {
  initialType: NewType;
  start: ComposerStart;
}) {
  const [type, setType] = useState<NewType>(initialType);
  // 投稿したあとに戻ってきても、前の下書きが残らないようにする
  const [round, setRound] = useState(0);
  const onDone = () => setRound((n) => n + 1);
  return (
    <>
      {!start.base && (
        <fieldset
          aria-label="投稿の種類"
          className="mb-6 flex gap-5 px-4 sm:px-0"
        >
          {TYPES.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={type === key}
              onClick={() => setType(key)}
              className={cn(
                "tap whitespace-nowrap py-1 text-17",
                type === key ? "font-extrabold" : "text-ink-3 hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </fieldset>
      )}
      {type === "story" ? (
        <StoryComposer
          key={round}
          genre={start.genre}
          favorites={start.favorites}
          onDone={onDone}
        />
      ) : (
        <PostComposer
          key={`${type}${round}`}
          kind={type}
          start={start}
          onDone={onDone}
        />
      )}
    </>
  );
}
