"use client";

import { Copy, Layers, MessageCircle, Play } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Page, PostView } from "@/domain/types";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/time";
import { GenreName } from "@/ui/genre-name";
import { HornsIcon } from "@/ui/icons";
import { LoadMore } from "@/ui/load-more";
import { Photo } from "@/ui/photo";
import { Wave } from "../riffs/wave";
import { type PostSource, usePosts } from "./use-posts";

export function GridSkeleton({ count = 9 }: { count?: number }) {
  return (
    <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5">
      {Array.from({ length: count }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 並びが変わらない置き場所
        <span key={i} className="skeleton aspect-4/5" />
      ))}
    </div>
  );
}

/** 3列の一覧。リフは波形、写真は写真で見せる。 */
export function PostGrid({
  source,
  first,
  empty,
  className,
}: {
  source: PostSource;
  first?: Page<PostView>;
  empty: ReactNode;
  className?: string;
}) {
  const { posts, isPending, more } = usePosts(source, first);
  if (isPending) return <GridSkeleton />;
  if (posts.length === 0) return empty;
  return (
    <div className={className}>
      <ul className="grid grid-cols-3 gap-0.5 sm:gap-1.5">
        {posts.map((post) => (
          <li key={post.id}>
            <Tile post={post} />
          </li>
        ))}
      </ul>
      <LoadMore {...more} />
    </div>
  );
}

export function Tile({
  post,
  className,
  sizes = "(min-width: 48rem) 300px, 33vw",
}: {
  post: PostView;
  className?: string;
  sizes?: string;
}) {
  const cover = post.media[0];
  return (
    <Link
      href={`/p/${post.id}`}
      aria-label={`${post.author.name}の投稿。${post.caption.slice(0, 40)}`}
      className={cn(
        "group relative block aspect-4/5 overflow-hidden bg-surface sm:rounded-chip",
        className,
      )}
    >
      {cover?.kind === "image" && <Photo media={cover} sizes={sizes} alt="" />}
      {cover?.kind === "video" && (
        <span className="grid size-full place-items-center bg-black text-white">
          <Play size={32} fill="currentColor" aria-hidden="true" />
        </span>
      )}
      {!cover && post.riff && <RiffTile post={post} />}
      {post.media.length > 1 && (
        <Copy
          size={16}
          aria-hidden="true"
          className="absolute top-2 right-2 text-white drop-shadow"
        />
      )}
      <span className="absolute inset-0 flex items-end gap-3 bg-linear-to-t from-black/70 to-60% to-transparent p-3 font-bold text-13 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        <span className="tabular flex items-center gap-1">
          <HornsIcon size={16} aria-hidden="true" />
          {formatCount(post.horns.total)}
        </span>
        <span className="tabular flex items-center gap-1">
          <MessageCircle size={15} aria-hidden="true" />
          {formatCount(post.commentCount)}
        </span>
      </span>
    </Link>
  );
}

function RiffTile({ post }: { post: PostView }) {
  const layers = post.riff?.layers ?? [];
  return (
    <span className="@container flex size-full flex-col p-[8%]">
      <GenreName slug={post.genre} className="text-[13cqw] leading-[1.02]" />
      <span className="mt-auto flex min-h-0 flex-col gap-1 text-ink-2">
        {layers.map((layer) => (
          <Wave
            key={layer.mediaId}
            peaks={layer.peaks.filter((_, i) => i % 3 === 0)}
            className="h-[11cqw] w-full"
          />
        ))}
      </span>
      {layers.length > 1 && (
        <span className="mt-2 flex items-center gap-1 text-12 text-ink-2">
          <Layers size={13} aria-hidden="true" />
          {layers.length}
        </span>
      )}
    </span>
  );
}
