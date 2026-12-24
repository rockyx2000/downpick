"use client";

import { Combobox } from "@base-ui/react/combobox";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useId, useState } from "react";
import { normalize } from "@/domain/genres";
import type { GigRef, GigView } from "@/domain/types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { dateParts } from "@/lib/time";
import { inputClass } from "@/ui/field";

/** 投稿に結びつけるライブを選ぶ。終わったばかりのライブがいちばん上に来る。 */
export function GigPicker({
  value,
  onChange,
}: {
  value: GigRef | null;
  onChange: (gig: GigRef | null) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const { data: gigs = [] } = useQuery({
    queryKey: ["gigs", "picker"],
    queryFn: async () => {
      const [past, upcoming] = await Promise.all([
        api.gigs.$get({ query: { when: "past" } }).then((r) => r.json()),
        api.gigs.$get({ query: { when: "upcoming" } }).then((r) => r.json()),
      ]);
      return [...past, ...upcoming];
    },
    enabled: open,
    staleTime: 60_000,
  });
  return (
    <Combobox.Root
      items={gigs}
      value={value}
      onValueChange={(gig: GigRef | null) =>
        onChange(gig && { id: gig.id, title: gig.title })
      }
      open={open}
      onOpenChange={setOpen}
      itemToStringLabel={(gig: GigRef) => gig.title}
      isItemEqualToValue={(a: GigRef, b: GigRef) => a.id === b.id}
      filter={({ id: gigId }: GigRef, query) => {
        const gig = gigs.find((g) => g.id === gigId);
        const words = gig
          ? [gig.title, gig.venue, ...gig.bands.map((b) => b.name)]
          : [];
        return words.some((w) => normalize(w).includes(normalize(query)));
      }}
    >
      <label htmlFor={id} className="mb-1.5 block font-bold text-13">
        ライブ
        <span className="ml-2 font-normal text-12 text-ink-3">任意</span>
      </label>
      <Combobox.InputGroup className="relative">
        <Combobox.Input
          id={id}
          placeholder="タイトル、会場、出演バンドで探す"
          className={cn(inputClass, "h-11 pr-10")}
        />
        <Combobox.Clear
          aria-label="ライブを外す"
          className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center"
        >
          <X size={16} />
        </Combobox.Clear>
      </Combobox.InputGroup>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={6} className="z-[55]">
          <Combobox.Popup className="pop max-h-[min(22rem,var(--available-height))] w-(--anchor-width) overflow-y-auto rounded-pop bg-raised p-1.5 shadow-pop outline-none">
            <Combobox.Empty className="px-3 text-13 text-ink-2 not-empty:py-3">
              見つかりません。先にライブのページで登録してください。
            </Combobox.Empty>
            <Combobox.List>
              {(gig: GigView) => {
                const { year, month, day } = dateParts(gig.startsAt);
                return (
                  <Combobox.Item
                    key={gig.id}
                    value={gig}
                    className="cursor-pointer rounded-control px-3 py-2 leading-snug outline-none data-highlighted:bg-line"
                  >
                    <span className="block truncate font-bold">
                      {gig.title}
                    </span>
                    <span className="tabular block truncate text-13 text-ink-2">
                      {year}年{month}月{day}日 {gig.venue}
                    </span>
                  </Combobox.Item>
                );
              }}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
