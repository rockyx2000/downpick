import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { Page, PostView } from "@/domain/types";

/** 投稿が入っている問い合わせのキー。必ず ["posts", …] か ["post", id] にする。 */
export const postKeys = {
  all: ["posts"] as const,
  feed: (tab: "eq" | "following") => ["posts", "feed", tab] as const,
  saved: ["posts", "saved"] as const,
  list: (filter: PostFilter) => ["posts", "list", filter] as const,
  one: (id: string) => ["post", id] as const,
};

export type PostFilter = {
  author?: string;
  kind?: "media" | "riff";
  genre?: string;
  tag?: string;
  band?: string;
  gig?: string;
  over?: string;
  q?: string;
};

type Pages = InfiniteData<Page<PostView>, string | undefined>;

const mapPages = (
  data: Pages | undefined,
  change: (items: PostView[]) => PostView[],
): Pages | undefined =>
  data && {
    ...data,
    pages: data.pages.map((p) => ({ ...p, items: change(p.items) })),
  };

/** 同じ投稿は一覧にも詳細にも出るので、画面にあるものを全部まとめて直す。 */
export function patchPost(
  client: QueryClient,
  id: string,
  change: (post: PostView) => PostView,
): void {
  client.setQueriesData<Pages>({ queryKey: postKeys.all }, (data) =>
    mapPages(data, (items) =>
      items.some((p) => p.id === id)
        ? items.map((p) => (p.id === id ? change(p) : p))
        : items,
    ),
  );
  client.setQueryData<PostView>(
    postKeys.one(id),
    (post) => post && change(post),
  );
}

export function removePosts(
  client: QueryClient,
  matches: (post: PostView) => boolean,
): void {
  client.setQueriesData<Pages>({ queryKey: postKeys.all }, (data) =>
    mapPages(data, (items) => items.filter((p) => !matches(p))),
  );
}
