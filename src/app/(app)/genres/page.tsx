import type { Metadata } from "next";
import { Suspense } from "react";
import { GENRES, isGenreSlug } from "@/domain/genres";
import { Atlas } from "@/features/genres/atlas";
import { requireViewer } from "@/server/auth/viewer";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "系統図" };

export default function AtlasPage({ searchParams }: PageProps<"/genres">) {
  return (
    <>
      <PageHeader title="系統図" className="mb-1" />
      <p className="mb-4 max-w-2xl px-4 text-ink-2 sm:px-0">
        {GENRES.length}
        のジャンルを、生まれた年の順に左から右へ、遅い系統から速い系統へ上から下に並べました。
      </p>
      <Suspense fallback={<div className="skeleton h-[70dvh]" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({
  searchParams,
}: Pick<PageProps<"/genres">, "searchParams">) {
  await requireViewer();
  const { focus } = await searchParams;
  return (
    <Atlas
      focus={typeof focus === "string" && isGenreSlug(focus) ? focus : null}
    />
  );
}
