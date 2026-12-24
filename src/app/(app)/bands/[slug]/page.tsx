import type { Metadata } from "next";
import { Suspense } from "react";
import { GigLine } from "@/features/gigs/gig-line";
import { GridSkeleton, PostGrid } from "@/features/posts/post-grid";
import { requireViewer } from "@/server/auth/viewer";
import { orNotFound } from "@/server/page";
import { getBand } from "@/server/services/bands";
import { byBand, listPosts } from "@/server/services/posts";
import { Empty } from "@/ui/empty";
import { FitName } from "@/ui/fit-name";
import { FollowToggle } from "@/ui/follow-toggle";
import { GenreLink } from "@/ui/genre-name";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "バンド" };

export default function BandPage({ params }: PageProps<"/bands/[slug]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<GridSkeleton />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: Pick<PageProps<"/bands/[slug]">, "params">) {
  const viewer = await requireViewer();
  const slug = decodeURIComponent((await params).slug);
  const band = orNotFound(() => getBand(viewer, slug));
  const coming = band.gigs.filter((g) => !g.isPast).reverse();
  const past = band.gigs.filter((g) => g.isPast);
  return (
    <>
      <PageHeader title="バンド" back className="mb-2">
        <FollowToggle
          key={slug}
          kind="band"
          slug={band.slug}
          initial={band.following}
        />
      </PageHeader>
      <div className="px-4 sm:px-0">
        <FitName text={band.name} genre={band.genres[0] ?? null} />
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-21">
          {band.genres.map((genre) => (
            <li key={genre} className="py-0.5 leading-none">
              <GenreLink slug={genre} />
            </li>
          ))}
        </ul>
        <p className="mt-3 flex flex-wrap gap-x-4 text-13 text-ink-2">
          <span className="tabular">{band.followers}人が追いかけ中</span>
          {band.isFictional && <span>デモのために作った架空のバンドです</span>}
        </p>
        {(coming.length > 0 || past.length > 0) && (
          <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {coming.length > 0 && (
              <Gigs title="これからのライブ" gigs={coming} />
            )}
            {past.length > 0 && <Gigs title="終わったライブ" gigs={past} />}
          </div>
        )}
        <h2 className="mt-10 mb-3 font-bold text-17">このバンドの投稿</h2>
      </div>
      <PostGrid
        key={slug}
        source={{ type: "list", filter: { band: band.id } }}
        first={listPosts(viewer.id, byBand(band.id))}
        empty={
          <Empty title="まだ投稿がありません">
            投稿するときに{band.name}をタグづけすると、ここに並びます。
          </Empty>
        }
      />
    </>
  );
}

function Gigs({
  title,
  gigs,
}: {
  title: string;
  gigs: Awaited<ReturnType<typeof getBand>>["gigs"];
}) {
  return (
    <section>
      <h2 className="mb-1 font-bold text-17">{title}</h2>
      <ul>
        {gigs.map((gig) => (
          <li key={gig.id}>
            <GigLine gig={gig} />
          </li>
        ))}
      </ul>
    </section>
  );
}
