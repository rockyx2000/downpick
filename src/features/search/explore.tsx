"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { SearchResults } from "@/domain/types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useDebounced } from "@/lib/use-debounced";
import { IconButton } from "@/ui/button";
import { inputClass } from "@/ui/field";
import { GenreLink, GenreName } from "@/ui/genre-name";
import { PersonRow } from "../people/person-row";
import { PostGrid } from "../posts/post-grid";

/** 人、バンド、ジャンル、タグ、投稿を1つの欄で探す。空のときは children を見せる。 */
export function Explore({
  initialQuery,
  children,
}: {
  initialQuery: string;
  children: ReactNode;
}) {
  const [query, setQuery] = useState(initialQuery);
  const field = useRef<HTMLInputElement>(null);
  const text = useDebounced(query.trim());

  useEffect(() => {
    // 検索語をURLに残す。再読み込みしても、人に送っても、同じ結果になる
    const search = text ? `?q=${encodeURIComponent(text)}` : "";
    if (window.location.search !== search) {
      window.history.replaceState(null, "", `/explore${search}`);
    }
  }, [text]);

  return (
    <>
      <div className="relative mb-7 px-4 sm:px-0">
        <Search
          aria-hidden="true"
          size={20}
          className="pointer-events-none absolute top-1/2 left-7 -translate-y-1/2 text-ink-3 sm:left-3.5"
        />
        <input
          ref={field}
          type="search"
          value={query}
          maxLength={80}
          aria-label="人、バンド、ジャンル、タグ、投稿を探す"
          placeholder="バンド、ジャンル、人を探す"
          onChange={(event) => setQuery(event.currentTarget.value)}
          className={cn(inputClass, "h-12 pr-12 pl-11")}
        />
        {query && (
          <IconButton
            icon={X}
            label="検索をやめる"
            size={18}
            className="absolute top-1.5 right-5.5 sm:right-1.5"
            onClick={() => {
              setQuery("");
              field.current?.focus();
            }}
          />
        )}
      </div>
      {query.trim() ? <Results text={text || query.trim()} /> : children}
    </>
  );
}

function Results({ text }: { text: string }) {
  const { data } = useQuery({
    queryKey: ["search", text],
    queryFn: async () => (await api.search.$get({ query: { q: text } })).json(),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  return (
    <div className="space-y-9">
      {data && <Named results={data} />}
      <section>
        <h2 className="mb-3 px-4 font-bold text-17 sm:px-0">投稿</h2>
        <PostGrid
          source={{ type: "list", filter: { q: text } }}
          empty={
            <p className="px-4 text-13 text-ink-2 sm:px-0">
              「{text}」を含む投稿はありません。
            </p>
          }
        />
      </section>
    </div>
  );
}

function Named({ results }: { results: SearchResults }) {
  const { genres, bands, people, tags } = results;
  return (
    <>
      {genres.length > 0 && (
        <section className="px-4 sm:px-0">
          <h2 className="mb-2 font-bold text-17">ジャンル</h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-28">
            {genres.map((slug) => (
              <li key={slug} className="py-0.5 leading-none">
                <GenreLink slug={slug} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {bands.length > 0 && (
        <section className="px-4 sm:px-0">
          <h2 className="mb-2 font-bold text-17">バンド</h2>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {bands.map((band) => (
              <li key={band.id}>
                <Link
                  href={`/bands/${band.slug}`}
                  className="-mx-2 flex items-baseline justify-between gap-3 rounded-control px-2 py-1.5 hover:bg-line"
                >
                  <span className="truncate font-bold">{band.name}</span>
                  {band.genres[0] && (
                    <GenreName
                      slug={band.genres[0]}
                      small
                      className="shrink-0 text-13 text-ink-2"
                    />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {people.length > 0 && (
        <section className="px-4 sm:px-0">
          <h2 className="mb-3 font-bold text-17">人</h2>
          <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {people.map((person) => (
              <li key={person.id} className="min-w-0">
                <PersonRow person={person} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {tags.length > 0 && (
        <section className="px-4 sm:px-0">
          <h2 className="mb-2 font-bold text-17">タグ</h2>
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {tags.map(({ tag, count }) => (
              <li key={tag}>
                <Link
                  href={`/tags/${encodeURIComponent(tag)}`}
                  className="tap underline-offset-4 hover:underline"
                >
                  <b>#{tag}</b>{" "}
                  <span className="tabular text-13 text-ink-3">{count}件</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
