import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { GigView } from "@/domain/types";
import { GigPoster } from "@/features/gigs/gig-poster";
import { dateParts } from "@/lib/time";
import { requireViewer } from "@/server/auth/viewer";
import { listGigs } from "@/server/services/gigs";
import { AvatarStack } from "@/ui/avatar";
import { ButtonLink } from "@/ui/button";
import { Empty } from "@/ui/empty";
import { LinkTabs } from "@/ui/link-tabs";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "ライブ" };

const TABS = [
  { key: "upcoming", label: "これから", href: "/gigs" },
  { key: "past", label: "終わったライブ", href: "/gigs?when=past" },
] as const;

export default function GigsPage({ searchParams }: PageProps<"/gigs">) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="ライブ">
        <ButtonLink href="/gigs/new" variant="outline" size="sm">
          <Plus size={16} aria-hidden="true" />
          ライブを登録
        </ButtonLink>
      </PageHeader>
      <Suspense fallback={<PostersSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({
  searchParams,
}: Pick<PageProps<"/gigs">, "searchParams">) {
  const viewer = await requireViewer();
  const when =
    (await searchParams).when === "past" ? "past" : ("upcoming" as const);
  const gigs = listGigs(viewer, when);
  return (
    <>
      <LinkTabs
        label="ライブの時期"
        tabs={TABS}
        current={when}
        className="mb-5"
      />
      {gigs.length === 0 ? (
        <Empty
          title="予定されているライブはありません"
          action={<ButtonLink href="/gigs/new">ライブを登録</ButtonLink>}
        >
          知っているライブを登録すると、同じ日に行く人が見つかります。
        </Empty>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 px-4 sm:gap-x-5 sm:px-0 lg:grid-cols-3">
          {gigs.map((gig, i) => (
            <li key={gig.id}>
              <GigCard gig={gig} eager={i < 3} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function GigCard({ gig, eager }: { gig: GigView; eager: boolean }) {
  const { month, day, weekday, time } = dateParts(gig.startsAt);
  return (
    <Link href={`/gigs/${gig.id}`} className="group block">
      <GigPoster
        gig={gig}
        eager={eager}
        sizes="(min-width: 64rem) 320px, 50vw"
        className="transition-opacity group-hover:opacity-90"
      />
      <span className="mt-3 block leading-snug">
        <span className="tabular block font-bold text-15">
          {month}月{day}日({weekday}) {time}
        </span>
        <span className="block font-bold text-17 underline-offset-4 group-hover:underline">
          {gig.title}
        </span>
        <span className="block text-13 text-ink-2">
          {gig.venue}({gig.area})
        </span>
      </span>
      <span className="mt-2 flex items-center gap-2 text-13 text-ink-2">
        {gig.friends.length > 0 && (
          <AvatarStack users={gig.friends.slice(0, 4)} size={22} />
        )}
        <span className="tabular">
          {gig.mine === "going" && "自分を含めて"}
          {gig.going}人が{gig.isPast ? "参戦" : "行く"}
        </span>
      </span>
    </Link>
  );
}

function PostersSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-8 px-4 sm:gap-x-5 sm:px-0 lg:grid-cols-3">
      {["a", "b", "c", "d", "e", "f"].map((key) => (
        <span key={key} className="skeleton aspect-[1080/1528]" />
      ))}
    </div>
  );
}
