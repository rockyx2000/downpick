"use client";

import { Combobox } from "@base-ui/react/combobox";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { useDeferredValue, useId, useState } from "react";
import { normalize } from "@/domain/genres";
import type { BandWithGenres } from "@/domain/types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { inputClass } from "@/ui/field";
import { GenreName } from "@/ui/genre-name";
import { toastError } from "@/ui/toast";
import { GenreSearchField, GenreWall } from "../genres/genre-wall";

/** 一覧の最後に置く「登録する」の行。 */
const NEW = "new";

export function BandPicker({
  label,
  hint,
  value,
  onChange,
  max,
  optional,
}: {
  label: string;
  hint?: string;
  value: BandWithGenres[];
  onChange: (bands: BandWithGenres[]) => void;
  max: number;
  optional?: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState<string | null>(null);
  const search = useDeferredValue(query.trim());
  const { data, isPlaceholderData } = useQuery({
    queryKey: ["bands", search],
    queryFn: async () =>
      (await api.bands.$get({ query: { q: search } })).json(),
    enabled: search !== "",
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const found = search === "" ? [] : (data ?? []);
  // いま入っている名前の結果が届いたか。届くまでは、台帳にないとは言い切れない
  const isSettled =
    search === query.trim() && data !== undefined && !isPlaceholderData;
  const isKnown = [...found, ...value].some(
    (b) => normalize(b.name) === normalize(search),
  );
  const results: BandWithGenres[] =
    search === "" || isKnown
      ? found
      : [...found, { id: NEW, slug: "", name: search, genres: [] }];
  const items = [
    ...results,
    ...value.filter((b) => !results.some((r) => r.id === b.id)),
  ];

  return (
    <div>
      <Combobox.Root
        multiple
        items={items}
        filteredItems={results}
        value={value}
        onValueChange={(next: BandWithGenres[]) => {
          if (next.some((b) => b.id === NEW)) setCreating(query.trim());
          else onChange(next.slice(0, max));
          setQuery("");
        }}
        inputValue={query}
        onInputValueChange={setQuery}
        itemToStringLabel={(band: BandWithGenres) => band.name}
        isItemEqualToValue={(a: BandWithGenres, b: BandWithGenres) =>
          a.id === b.id
        }
        autoHighlight
      >
        <label htmlFor={id} className="mb-1.5 block font-bold text-13">
          {label}
          {optional && (
            <span className="ml-2 font-normal text-12 text-ink-3">任意</span>
          )}
        </label>
        <Combobox.InputGroup
          className={cn(
            inputClass,
            "flex min-h-11 cursor-text flex-wrap items-center py-1 focus-within:border-ink",
          )}
        >
          <Combobox.Chips className="flex w-full flex-wrap items-center gap-1">
            {value.map((band) => (
              <Combobox.Chip
                key={band.id}
                aria-label={band.name}
                className="flex h-8 items-center gap-1 rounded-chip bg-line pr-1 pl-2.5 font-bold text-13 outline-none focus-within:bg-ink focus-within:text-ground"
              >
                {band.name}
                <Combobox.ChipRemove
                  aria-label={`${band.name}を外す`}
                  className="grid size-6 place-items-center"
                >
                  <X size={14} />
                </Combobox.ChipRemove>
              </Combobox.Chip>
            ))}
            {value.length < max && (
              <Combobox.Input
                id={id}
                placeholder={value.length === 0 ? "バンド名で探す" : ""}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || isSettled) return;
                  if (query.trim() === "") return;
                  // 前の結果を選んだり、フォームごと送ったりしないよう、結果を待つ
                  event.preventDefault();
                  event.preventBaseUIHandler();
                }}
                className="h-8 min-w-24 flex-1 bg-transparent outline-none"
              />
            )}
          </Combobox.Chips>
        </Combobox.InputGroup>
        {hint && <p className="mt-1 text-12 text-ink-3">{hint}</p>}
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={6} className="z-[55]">
            <Combobox.Popup
              className={cn(
                "pop max-h-[min(20rem,var(--available-height))] w-(--anchor-width) overflow-y-auto rounded-pop bg-raised p-1.5 shadow-pop outline-none",
                results.length === 0 && "hidden",
              )}
            >
              <Combobox.List>
                {(band: BandWithGenres) => (
                  <Combobox.Item
                    key={band.id}
                    value={band}
                    disabled={band.id === NEW && !isSettled}
                    className="flex cursor-pointer items-center gap-3 rounded-control px-3 py-2 outline-none data-disabled:cursor-default data-highlighted:bg-line data-disabled:opacity-45 data-selected:opacity-45"
                  >
                    {band.id === NEW ? (
                      <>
                        <Plus size={16} aria-hidden="true" />「{band.name}
                        」を登録する
                      </>
                    ) : (
                      <>
                        <span className="min-w-0 flex-1 truncate font-bold">
                          {band.name}
                        </span>
                        {band.genres[0] && (
                          <GenreName
                            slug={band.genres[0]}
                            small
                            className="shrink-0 text-13 text-ink-2"
                          />
                        )}
                      </>
                    )}
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {creating !== null && (
        <NewBand
          name={creating}
          onClose={() => setCreating(null)}
          onCreated={(band) => {
            onChange([...value, band].slice(0, max));
            setCreating(null);
          }}
        />
      )}
    </div>
  );
}

/** 台帳にないバンドを登録する。ジャンルを決めないと登録できない。(ADR 0002) */
function NewBand({
  name,
  onClose,
  onCreated,
}: {
  name: string;
  onClose: () => void;
  onCreated: (band: BandWithGenres) => void;
}) {
  const client = useQueryClient();
  const [query, setQuery] = useState("");
  const [genres, setGenres] = useState<string[]>([]);
  const create = useMutation({
    mutationFn: async () =>
      (await api.bands.$post({ json: { name, genres } })).json(),
    onSuccess: (band) => {
      void client.invalidateQueries({ queryKey: ["bands"] });
      onCreated(band);
    },
    onError: toastError,
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`「${name}」のジャンル`}
      description="3つまで選べます。1つ目がバンド名の書体になります。"
      wide
      footer={
        <Button
          disabled={genres.length === 0}
          busy={create.isPending}
          onClick={() => create.mutate()}
        >
          バンドを登録する
        </Button>
      }
    >
      <div className="sticky top-0 z-10 -mt-1 bg-raised pt-1 pb-4">
        <GenreSearchField value={query} onChange={setQuery} autoFocus />
      </div>
      <GenreWall
        query={query}
        selected={genres}
        onToggle={(slug) =>
          setGenres((all) =>
            all.includes(slug)
              ? all.filter((g) => g !== slug)
              : [...all, slug].slice(0, 3),
          )
        }
      />
    </Dialog>
  );
}
