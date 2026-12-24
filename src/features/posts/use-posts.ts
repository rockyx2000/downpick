"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import type { FeedTab, Page, PostView } from "@/domain/types";
import { api } from "@/lib/api";
import { type PostFilter, postKeys } from "@/lib/post-cache";

export type PostSource =
  | { type: "feed"; tab: FeedTab }
  | { type: "saved" }
  | { type: "list"; filter: PostFilter };

const keyOf = (source: PostSource) =>
  source.type === "feed"
    ? postKeys.feed(source.tab)
    : source.type === "saved"
      ? postKeys.saved
      : postKeys.list(source.filter);

async function load(
  source: PostSource,
  cursor: string | undefined,
): Promise<Page<PostView>> {
  const at = cursor ? { cursor } : {};
  switch (source.type) {
    case "feed":
      return (
        await api.feed.$get({ query: { tab: source.tab, ...at } })
      ).json();
    case "saved":
      return (await api.saved.$get({ query: at })).json();
    case "list":
      return (
        await api.posts.$get({ query: { ...source.filter, ...at } })
      ).json();
  }
}

/** 投稿の一覧はどれもこの1つで読む。最初の1ページはサーバーが描いた分を引き継ぐ。 */
export function usePosts(source: PostSource, first?: Page<PostView>) {
  const query = useInfiniteQuery({
    queryKey: keyOf(source),
    queryFn: ({ pageParam }) => load(source, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    initialData: first && { pages: [first], pageParams: [undefined] },
    staleTime: 5 * 60_000,
  });
  // 読んでいる間に新しい投稿が入ると、続きのページと重なることがある
  const seen = new Set<string>();
  const posts = (query.data?.pages ?? [])
    .flatMap((p) => p.items)
    .filter((p) => !seen.has(p.id) && seen.add(p.id));
  return {
    posts,
    isPending: query.isPending,
    more: {
      hasMore: query.hasNextPage,
      busy: query.isFetching,
      failed: query.isFetchNextPageError,
      onMore: () => void query.fetchNextPage(),
    },
  };
}
