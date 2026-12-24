"use client";

import type { ReactNode } from "react";
import type { Page, PostView } from "@/domain/types";
import { LoadMore } from "@/ui/load-more";
import { PostCard } from "./post-card";
import { type PostSource, usePosts } from "./use-posts";

/** 投稿を1本の流れとして上から見せる一覧。 */
export function PostList({
  source,
  first,
  empty,
}: {
  source: PostSource;
  first: Page<PostView>;
  empty: ReactNode;
}) {
  const { posts, more } = usePosts(source, first);
  if (posts.length === 0) return empty;
  return (
    <>
      <div className="space-y-9">
        {posts.map((post, i) => (
          <PostCard key={post.id} post={post} eager={i === 0} />
        ))}
      </div>
      <LoadMore {...more} />
    </>
  );
}
