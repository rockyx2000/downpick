"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { getGenre } from "@/domain/genres";
import { cn } from "@/lib/cn";
import { Dialog, useOpen } from "@/ui/dialog";
import { inputClass } from "@/ui/field";
import { GenreName } from "@/ui/genre-name";
import { GenreSearchField, GenreWall } from "./genre-wall";

/** 投稿につける1つのジャンルを選ぶ欄。ここが空のままでは投稿できない。(ADR 0002) */
export function GenreField({
  value,
  onChange,
  favorites,
  error,
}: {
  value: string | null;
  onChange: (slug: string) => void;
  favorites: readonly string[];
  error?: string | null;
}) {
  const [open, setOpen] = useOpen();
  const [query, setQuery] = useState("");
  return (
    <div>
      <span className="mb-1.5 block font-bold text-13">ジャンル</span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={
          value
            ? `ジャンル ${getGenre(value).name}。変更する`
            : "ジャンルを選ぶ"
        }
        className={cn(
          inputClass,
          "flex min-h-14 items-center justify-between gap-3 text-left",
          error && "border-danger",
        )}
      >
        {value ? (
          <GenreName slug={value} className="py-2 text-21" />
        ) : (
          <span className="text-ink-3">1つ選んでください</span>
        )}
        <ChevronDown size={18} aria-hidden="true" className="text-ink-3" />
      </button>
      {error && (
        <p role="alert" className="mt-1 text-12 text-danger">
          {error}
        </p>
      )}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          setQuery("");
        }}
        title="ジャンルを選ぶ"
        wide
      >
        <div className="sticky top-0 z-10 -mt-1 bg-raised pt-1 pb-4">
          <GenreSearchField value={query} onChange={setQuery} autoFocus />
        </div>
        <GenreWall
          query={query}
          first={favorites}
          selected={value ? [value] : []}
          onToggle={(slug) => {
            onChange(slug);
            setOpen(false);
            setQuery("");
          }}
        />
      </Dialog>
    </div>
  );
}
