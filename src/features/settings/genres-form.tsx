"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { GripVertical, X } from "lucide-react";
import { Reorder } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getGenre } from "@/domain/genres";
import { api } from "@/lib/api";
import { postKeys } from "@/lib/post-cache";
import { Button, IconButton } from "@/ui/button";
import { Dialog, useOpen } from "@/ui/dialog";
import { GenreName } from "@/ui/genre-name";
import { toast, toastError } from "@/ui/toast";
import { GenreSearchField, GenreWall } from "../genres/genre-wall";

const MAX = 20;

/** 好きなジャンル。並び順がそのまま、プロフィールの見出しの大きさになる。 */
export function GenresForm({ initial }: { initial: string[] }) {
  const router = useRouter();
  const client = useQueryClient();
  const [genres, setGenres] = useState(initial);
  const [picking, setPicking] = useOpen();
  const [query, setQuery] = useState("");
  const changed = genres.join() !== initial.join();
  const save = useMutation({
    mutationFn: async () => api.me.genres.$put({ json: { genres } }),
    onSuccess: () => {
      toast("好きなジャンルを保存しました。");
      void client.invalidateQueries({ queryKey: postKeys.all });
      router.refresh();
    },
    onError: toastError,
  });
  const toggle = (slug: string) =>
    setGenres((all) => {
      if (all.includes(slug)) return all.filter((g) => g !== slug);
      if (all.length >= MAX) {
        toast(`選べるのは${MAX}ジャンルまでです。`);
        return all;
      }
      return [...all, slug];
    });
  const move = (slug: string, step: number) =>
    setGenres((all) => {
      const at = all.indexOf(slug);
      const to = at + step;
      if (to < 0 || to >= all.length) return all;
      const next = [...all];
      next.splice(at, 1);
      next.splice(to, 0, slug);
      return next;
    });
  return (
    <div>
      <Reorder.Group
        as="ol"
        axis="y"
        values={genres}
        onReorder={setGenres}
        className="space-y-1"
      >
        {genres.map((slug) => (
          <Reorder.Item
            key={slug}
            value={slug}
            className="flex cursor-grab items-center gap-2 rounded-control bg-surface py-1 pr-1 pl-2 active:cursor-grabbing"
          >
            <button
              type="button"
              aria-label={`${getGenre(slug).name}を動かす。上下の矢印キーで並べ替え`}
              onKeyDown={(event) => {
                if (event.key === "ArrowUp") move(slug, -1);
                else if (event.key === "ArrowDown") move(slug, 1);
                else return;
                event.preventDefault();
              }}
              className="tap cursor-grab touch-none text-ink-3"
            >
              <GripVertical size={18} />
            </button>
            <GenreName slug={slug} className="flex-1 py-2 text-21" />
            <IconButton
              icon={X}
              label={`${getGenre(slug).name}を外す`}
              size={18}
              disabled={genres.length === 1}
              onClick={() => toggle(slug)}
            />
          </Reorder.Item>
        ))}
      </Reorder.Group>
      <div className="mt-4 flex gap-2">
        <Button
          disabled={!changed}
          busy={save.isPending}
          onClick={() => save.mutate()}
        >
          ジャンルを保存
        </Button>
        <Button variant="outline" onClick={() => setPicking(true)}>
          足す、外す
        </Button>
      </div>
      <Dialog
        open={picking}
        onOpenChange={(open) => {
          setPicking(open);
          setQuery("");
        }}
        title={`好きなジャンル ${genres.length}/${MAX}`}
        wide
        footer={<Button onClick={() => setPicking(false)}>選び終わる</Button>}
      >
        <div className="sticky top-0 z-10 -mt-1 bg-raised pt-1 pb-4">
          <GenreSearchField value={query} onChange={setQuery} autoFocus />
        </div>
        <GenreWall query={query} selected={genres} onToggle={toggle} />
      </Dialog>
    </div>
  );
}
