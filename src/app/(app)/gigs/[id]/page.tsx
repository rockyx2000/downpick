import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Attendance } from "@/features/gigs/attendance";
import { GigMenu } from "@/features/gigs/gig-menu";
import { GigBill, GigPoster } from "@/features/gigs/gig-poster";
import { GridSkeleton, PostGrid } from "@/features/posts/post-grid";
import { dateParts, formatClock } from "@/lib/time";
import { requireViewer } from "@/server/auth/viewer";
import { orNotFound } from "@/server/page";
import { getGig, gigPeople } from "@/server/services/gigs";
import { byGig, listPosts } from "@/server/services/posts";
import { Avatar } from "@/ui/avatar";
import { ButtonLink } from "@/ui/button";
import { Empty } from "@/ui/empty";
import { PageHeader } from "@/ui/page-header";
import { RichText } from "@/ui/rich-text";

export const metadata: Metadata = { title: "ライブ" };

export default function GigPage({ params }: PageProps<"/gigs/[id]">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<GridSkeleton />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: Pick<PageProps<"/gigs/[id]">, "params">) {
  const viewer = await requireViewer();
  const { id } = await params;
  const gig = orNotFound(() => getGig(viewer, id));
  const people = gigPeople(viewer, id);
  const { year, month, day, weekday, time } = dateParts(gig.startsAt);
  return (
    <>
      <PageHeader title="ライブ" back>
        {gig.isMine && <GigMenu gig={gig} />}
      </PageHeader>
      <div className="grid gap-x-10 gap-y-6 px-4 sm:px-0 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <div className="max-lg:mx-auto max-lg:w-3/5 lg:sticky lg:top-6 lg:self-start">
          <GigPoster gig={gig} eager sizes="(min-width: 64rem) 336px, 60vw" />
        </div>
        <div>
          <p className="tabular font-bold text-17">
            {year}年{month}月{day}日({weekday})
          </p>
          <h1 className="font-extrabold text-40">{gig.title}</h1>
          <dl className="mt-4 grid grid-cols-[4rem_1fr] gap-y-1.5">
            <dt className="text-ink-2">会場</dt>
            <dd>
              {gig.venue}({gig.area})
            </dd>
            <dt className="text-ink-2">時間</dt>
            <dd className="tabular">
              {gig.doorsAt && `開場 ${formatClock(gig.doorsAt)}、`}開演 {time}
            </dd>
            {gig.price && (
              <>
                <dt className="text-ink-2">料金</dt>
                <dd>{gig.price}</dd>
              </>
            )}
          </dl>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Attendance key={gig.id} gig={gig} />
            <p className="tabular text-13 text-ink-2">
              {gig.going}人が{gig.isPast ? "参戦" : "行く"}
              {!gig.isPast && gig.interested > 0 && (
                <>、{gig.interested}人が気になっています</>
              )}
            </p>
          </div>
          {gig.about && (
            <p className="mt-6 max-w-2xl whitespace-pre-line">
              <RichText text={gig.about} />
            </p>
          )}
          <h2 className="mt-9 mb-4 font-bold text-17">出演</h2>
          <GigBill gig={gig} />
          {people.length > 0 && (
            <section className="mt-9">
              <h2 className="mb-3 font-bold text-17">
                {gig.isPast ? "参戦した人" : "行く人"}
              </h2>
              <ul className="flex flex-wrap gap-2.5">
                {people.map((person) => (
                  <li key={person.id}>
                    <Link
                      href={`/u/${person.username}`}
                      title={person.name}
                      aria-label={person.name}
                      className="block transition-opacity hover:opacity-80"
                    >
                      <Avatar user={person} size={40} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
      <h2 className="mt-12 mb-3 px-4 font-bold text-17 sm:px-0">
        このライブの投稿
      </h2>
      <PostGrid
        key={id}
        source={{ type: "list", filter: { gig: id } }}
        first={listPosts(viewer.id, byGig(id))}
        empty={
          <Empty
            title="まだ投稿がありません"
            action={
              <ButtonLink href={`/new?gig=${id}`}>このライブで投稿</ButtonLink>
            }
          >
            写真でも、感想のひとことでも。
          </Empty>
        }
      />
    </>
  );
}
