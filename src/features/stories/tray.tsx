"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import type { StoryReel, Viewer } from "@/domain/types";
import { api } from "@/lib/api";
import { Avatar } from "@/ui/avatar";

export const storiesKey = ["stories"] as const;

/** ホームの上に並ぶ、24時間で消えるストーリー。 */
export function StoryTray({
  viewer,
  initial,
}: {
  viewer: Viewer;
  initial: StoryReel[];
}) {
  const { data: reels } = useQuery({
    queryKey: storiesKey,
    queryFn: async () => (await api.stories.$get()).json(),
    initialData: initial,
  });
  const mine = reels.find((r) => r.author.id === viewer.id);
  const others = reels.filter((r) => r.author.id !== viewer.id);
  return (
    <section aria-label="ストーリー">
      <ul className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1 sm:px-0">
        <li className="relative w-17 shrink-0">
          <Link
            href={mine ? `/stories/${viewer.username}` : "/new?type=story"}
            className="flex flex-col items-center gap-1.5"
          >
            <Avatar
              user={viewer}
              size={62}
              ring={mine ? (mine.allSeen ? "seen" : "new") : undefined}
            />
            <span className="w-full truncate text-center text-12">
              {mine ? "自分" : "追加する"}
            </span>
          </Link>
          <Link
            href="/new?type=story"
            aria-label="ストーリーを追加する"
            className="tap absolute top-12 right-0 grid size-6 place-items-center rounded-full border-2 border-ground bg-ink text-ground"
          >
            <Plus size={14} strokeWidth={3} aria-hidden="true" />
          </Link>
        </li>
        {others.map(({ author, allSeen }) => (
          <li key={author.id} className="w-17 shrink-0">
            <Link
              href={`/stories/${author.username}`}
              aria-label={`${author.name}のストーリー${allSeen ? "、見ました" : ""}`}
              className="flex flex-col items-center gap-1.5"
            >
              <Avatar user={author} size={62} ring={allSeen ? "seen" : "new"} />
              <span className="w-full truncate text-center text-12">
                {author.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
