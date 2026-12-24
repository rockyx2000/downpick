"use client";

import { Search } from "lucide-react";
import { FAMILIES } from "@/domain/families";
import { GENRES, searchGenres } from "@/domain/genres";
import { cn } from "@/lib/cn";
import { inputClass } from "@/ui/field";
import { FamilyName, GenreName } from "@/ui/genre-name";

export function GenreSearchField({
  value,
  onChange,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="relative">
      <Search
        aria-hidden="true"
        size={18}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3"
      />
      <input
        type="search"
        value={value}
        // biome-ignore lint/a11y/noAutofocus: ジャンルを探すために開いたダイアログの、最初の操作だから
        autoFocus={autoFocus}
        aria-label="ジャンルかバンド名で探す"
        placeholder="ジャンルかバンド名で探す"
        onChange={(event) => onChange(event.currentTarget.value)}
        className={cn(inputClass, "h-11 pl-10")}
      />
    </div>
  );
}

function Chip({
  slug,
  selected,
  onToggle,
}: {
  slug: string;
  selected: boolean;
  onToggle: (slug: string) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onToggle(slug)}
      className={cn(
        "rounded-chip px-2.5 py-2 text-17 transition-colors",
        selected ? "bg-ink text-ground" : "hover:bg-line",
      )}
    >
      <GenreName slug={slug} />
    </button>
  );
}

/** 88のジャンルを、遅い系統から順に、それぞれの声で並べた壁。 */
export function GenreWall({
  query,
  selected,
  onToggle,
  first = [],
}: {
  query: string;
  selected: readonly string[];
  onToggle: (slug: string) => void;
  /** 先頭に出す、好きなジャンル */
  first?: readonly string[];
}) {
  const chips = (slugs: readonly string[]) => (
    <div className="-ml-2.5 flex flex-wrap gap-x-0.5">
      {slugs.map((slug) => (
        <Chip
          key={slug}
          slug={slug}
          selected={selected.includes(slug)}
          onToggle={onToggle}
        />
      ))}
    </div>
  );
  if (query.trim()) {
    const found = searchGenres(query, 30).map((g) => g.slug);
    return found.length > 0 ? (
      chips(found)
    ) : (
      <p className="py-8 text-center text-13 text-ink-2">
        「{query}」は見つかりません。
        <br />
        別の書き方か、代表的なバンド名で探してみてください。
      </p>
    );
  }
  return (
    <div className="space-y-5">
      {first.length > 0 && (
        <section>
          <h3 className="mb-1 text-13 text-ink-2">好きなジャンル</h3>
          {chips(first)}
        </section>
      )}
      {FAMILIES.map((family) => (
        <section key={family.slug}>
          <h3 className="mb-1 flex items-baseline gap-2 text-13 text-ink-2">
            <FamilyName slug={family.slug} />
            {family.ja}
          </h3>
          {chips(
            GENRES.filter((g) => g.family === family.slug).map((g) => g.slug),
          )}
        </section>
      ))}
    </div>
  );
}
