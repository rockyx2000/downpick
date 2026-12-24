"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { CommentView, Page, PostView } from "@/domain/types";
import { api } from "@/lib/api";
import { postKeys } from "@/lib/post-cache";
import { Comments } from "../comments/comments";
import { PostCard } from "./post-card";
import { Tile } from "./post-grid";
import { usePosts } from "./use-posts";

export function PostDetail({
  initial,
  comments,
  stacked,
}: {
  initial: PostView;
  comments: CommentView[];
  /** このリフの上に重ねられたリフ */
  stacked: Page<PostView> | null;
}) {
  const { data: post } = useQuery({
    queryKey: postKeys.one(initial.id),
    queryFn: async () =>
      (await api.posts[":id"].$get({ param: { id: initial.id } })).json(),
    initialData: initial,
  });
  return (
    <>
      <PostCard post={post} eager detail />
      <section
        id="comments"
        className="mt-4 scroll-mt-20 border-line border-t px-4 pt-3 sm:px-0"
      >
        <Comments post={post} initial={comments} className="bg-ground" />
      </section>
      {stacked && stacked.items.length > 0 && (
        <Stacked id={post.id} first={stacked} />
      )}
    </>
  );
}

function Stacked({ id, first }: { id: string; first: Page<PostView> }) {
  const { posts } = usePosts({ type: "list", filter: { over: id } }, first);
  return (
    <section id="stacked" className="mt-8 scroll-mt-20 px-4 sm:px-0">
      <h2 className="mb-3 font-bold text-17">この上に重なったリフ</h2>
      <ul className="grid grid-cols-3 gap-1.5">
        {posts.map((post) => (
          <li key={post.id}>
            <Tile post={post} />
            <Link
              href={`/u/${post.author.username}`}
              className="mt-1 block truncate text-13 text-ink-2 hover:text-ink"
            >
              {post.author.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
