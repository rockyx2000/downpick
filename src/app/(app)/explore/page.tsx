import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PersonRow } from "@/features/people/person-row";
import { GridSkeleton, PostGrid } from "@/features/posts/post-grid";
import { Explore } from "@/features/search/explore";
import { cn } from "@/lib/cn";
import { requireViewer } from "@/server/auth/viewer";
import { busyGenres } from "@/server/services/bands";
import { listPosts } from "@/server/services/posts";
import { suggestPeople } from "@/server/services/users";
import { Empty } from "@/ui/empty";
import { GenreLink } from "@/ui/genre-name";

export const metadata: Metadata = { title: "探す" };

export default function ExplorePage({ searchParams }: PageProps<"/explore">) {
  return (
    <div className="mx-auto max-w-4xl pt-3 md:pt-0">
      <h1 className="sr-only">探す</h1>
      <Suspense fallback={<GridSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** 投稿が多いジャンルほど大きく書く。 */
const SIZES = ["text-64", "text-64", "text-40", "text-40", "text-28"];

async function Content({
  searchParams,
}: Pick<PageProps<"/explore">, "searchParams">) {
  const viewer = await requireViewer();
  const { q } = await searchParams;
  const busy = busyGenres(viewer, 10);
  const people = suggestPeople(viewer, 4);
  return (
    <Explore initialQuery={typeof q === "string" ? q.slice(0, 80) : ""}>
      <section className="px-4 sm:px-0">
        <h2 className="mb-3 flex items-baseline justify-between font-bold text-17">
          いま鳴っているジャンル
          <Link
            href="/genres"
            className="font-normal text-13 text-ink-2 underline underline-offset-4 hover:text-ink"
          >
            系統図で全部見る
          </Link>
        </h2>
        <ul className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          {busy.map(({ genre }, i) => (
            <li
              key={genre}
              className={cn(
                "py-1 max-sm:text-28",
                SIZES[Math.floor(i / 2)] ?? "text-28",
              )}
            >
              <GenreLink slug={genre} />
            </li>
          ))}
        </ul>
      </section>
      {people.length > 0 && (
        <section className="mt-9 px-4 sm:px-0">
          <h2 className="mb-3 font-bold text-17">音が近い人</h2>
          <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {people.map((person) => (
              <li key={person.id} className="min-w-0">
                <PersonRow person={person} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <h2 className="mt-9 mb-3 px-4 font-bold text-17 sm:px-0">新着</h2>
      <PostGrid
        source={{ type: "list", filter: {} }}
        first={listPosts(viewer.id, undefined)}
        empty={<Empty title="まだ投稿がありません" />}
      />
    </Explore>
  );
}
