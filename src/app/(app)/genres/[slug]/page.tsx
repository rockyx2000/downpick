import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { familyBySlug } from "@/domain/families";
import { getGenre, isGenreSlug, similarGenres } from "@/domain/genres";
import { AmpPanel } from "@/features/genres/amp-panel";
import { GridSkeleton, PostGrid } from "@/features/posts/post-grid";
import { requireViewer } from "@/server/auth/viewer";
import { bandsOfGenre, genreStats } from "@/server/services/bands";
import { byGenre, listPosts } from "@/server/services/posts";
import { ButtonLink } from "@/ui/button";
import { Empty } from "@/ui/empty";
import { FitName } from "@/ui/fit-name";
import { FollowToggle } from "@/ui/follow-toggle";
import { GenreLink } from "@/ui/genre-name";
import { PageHeader } from "@/ui/page-header";

export async function generateMetadata({
  params,
}: PageProps<"/genres/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: isGenreSlug(slug) ? getGenre(slug).name : "ジャンル" };
}

export default function GenrePage({ params }: PageProps<"/genres/[slug]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<GridSkeleton />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({
  params,
}: Pick<PageProps<"/genres/[slug]">, "params">) {
  const viewer = await requireViewer();
  const { slug } = await params;
  if (!isGenreSlug(slug)) notFound();
  const genre = getGenre(slug);
  const stats = genreStats(viewer, slug);
  const bands = bandsOfGenre(slug);
  // 親子はとなりの列に出しているので、ここには血のつながらない近さだけを並べる
  const near = similarGenres(slug, 20)
    .map((g) => g.slug)
    .filter((s) => !genre.parents.includes(s) && !genre.children.includes(s))
    .slice(0, 5);
  return (
    <>
      <PageHeader title="ジャンル" back className="mb-2">
        <FollowToggle
          key={slug}
          kind="genre"
          slug={slug}
          initial={stats.following}
        />
      </PageHeader>
      <div className="px-4 sm:px-0">
        <FitName text={genre.name} genre={slug} />
        <p className="mt-3 flex flex-wrap gap-x-4 text-13 text-ink-2">
          <span className="font-bold text-ink">{genre.ja}</span>
          <span>{genre.year}年ごろから</span>
          <span>{familyBySlug.get(genre.family)?.ja}</span>
          <span className="tabular">{stats.people}人が好き</span>
        </p>
        <p className="mt-4 max-w-2xl text-17">{genre.about}</p>

        <h2 className="sr-only">音の特徴</h2>
        <div className="mt-6">
          <AmpPanel sound={genre.sound} />
        </div>

        <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-3">
          <Relatives title="もとになったジャンル" slugs={genre.parents}>
            すべての源流です。
          </Relatives>
          <Relatives title="ここから生まれたジャンル" slugs={genre.children}>
            まだ枝分かれしていません。
          </Relatives>
          <Relatives title="鳴りが近いジャンル" slugs={near} />
        </div>
        <Link
          href={`/genres?focus=${slug}`}
          className="mt-5 inline-block text-13 underline underline-offset-4 hover:text-ink-2"
        >
          系統図で場所を見る
        </Link>

        {bands.length > 0 && (
          <section className="mt-9">
            <h2 className="mb-2 font-bold text-17">バンド</h2>
            <ul className="flex flex-wrap gap-x-5 gap-y-1">
              {bands.map((band) => (
                <li key={band.id}>
                  <Link
                    href={`/bands/${band.slug}`}
                    className="tap underline-offset-4 hover:underline"
                  >
                    {band.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <h2 className="mt-10 mb-3 font-bold text-17">投稿</h2>
      </div>
      <PostGrid
        key={slug}
        source={{ type: "list", filter: { genre: slug } }}
        first={listPosts(viewer.id, byGenre(slug))}
        empty={
          <Empty
            title="まだ投稿がありません"
            action={
              <ButtonLink href={`/new?genre=${slug}`}>
                最初の1つを投稿する
              </ButtonLink>
            }
          >
            {genre.name}を鳴らしている人を待っています。
          </Empty>
        }
      />
    </>
  );
}

function Relatives({
  title,
  slugs,
  children,
}: {
  title: string;
  slugs: readonly string[];
  children?: string;
}) {
  return (
    <section>
      <h2 className="mb-1.5 text-13 text-ink-2">{title}</h2>
      {slugs.length > 0 ? (
        <ul className="space-y-0.5 text-21">
          {slugs.map((slug) => (
            <li key={slug} className="py-1 leading-none">
              <GenreLink slug={slug} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-15">{children}</p>
      )}
    </section>
  );
}
