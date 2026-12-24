import type { Metadata } from "next";
import { Suspense } from "react";
import { isGenreSlug } from "@/domain/genres";
import { NewPost } from "@/features/composer/new-post";
import { requireViewer } from "@/server/auth/viewer";
import { orNotFound } from "@/server/page";
import { favoriteGenres } from "@/server/services/feed";
import { getGig } from "@/server/services/gigs";
import { getPost } from "@/server/services/posts";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "投稿する" };

export default function NewPage({ searchParams }: PageProps<"/new">) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="投稿する" back className="mb-3" />
      <Suspense fallback={<div className="skeleton h-[60dvh]" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({
  searchParams,
}: Pick<PageProps<"/new">, "searchParams">) {
  const viewer = await requireViewer();
  const { over, gig: gigId, genre, type } = await searchParams;
  const base =
    typeof over === "string" ? orNotFound(() => getPost(over, viewer)) : null;
  const gig =
    typeof gigId === "string" ? orNotFound(() => getGig(viewer, gigId)) : null;
  return (
    <NewPost
      key={`${over ?? ""}:${gigId ?? ""}:${genre ?? ""}:${type ?? ""}`}
      initialType={
        base?.riff || type === "riff"
          ? "riff"
          : type === "story"
            ? "story"
            : "media"
      }
      start={{
        base: base?.riff ? base : null,
        gig: gig && { ref: { id: gig.id, title: gig.title }, bands: gig.bands },
        genre: typeof genre === "string" && isGenreSlug(genre) ? genre : null,
        favorites: favoriteGenres(viewer.id),
      }}
    />
  );
}
