import Link from "next/link";
import { Suspense } from "react";
import { EqPanel } from "@/features/feed/eq-panel";
import { FeedSkeleton, HomeFeed } from "@/features/feed/home-feed";
import { GigLine } from "@/features/gigs/gig-line";
import { PersonRow } from "@/features/people/person-row";
import { StoryTray } from "@/features/stories/tray";
import { requireViewer } from "@/server/auth/viewer";
import { favoriteGenres, getEq, recommendedFeed } from "@/server/services/feed";
import { gigsForYou } from "@/server/services/gigs";
import { storyTray } from "@/server/services/stories";
import { suggestPeople } from "@/server/services/users";

const frame =
  "mx-auto max-w-[37.5rem] pt-3 md:pt-0 xl:mx-0 xl:grid xl:max-w-none xl:grid-cols-[37.5rem_21rem] xl:justify-between";

export default function HomePage() {
  return (
    <div className={frame}>
      <h1 className="sr-only">ホーム</h1>
      <Suspense fallback={<FeedSkeleton />}>
        <Home />
      </Suspense>
    </div>
  );
}

async function Home() {
  const viewer = await requireViewer();
  const eq = getEq(viewer.id);
  const genres = favoriteGenres(viewer.id);
  const people = suggestPeople(viewer, 4);
  const gigs = gigsForYou(viewer, 3);
  return (
    <>
      <div className="min-w-0">
        <StoryTray viewer={viewer} initial={storyTray(viewer)} />
        <HomeFeed first={recommendedFeed(viewer.id)} eq={eq} genres={genres} />
      </div>
      <aside
        aria-label="フィードの調整とおすすめ"
        className="no-scrollbar sticky top-6 hidden max-h-[calc(100dvh-3rem)] space-y-8 self-start overflow-y-auto pb-4 xl:block"
      >
        <div>
          <h2 className="font-bold text-15">フィードEQ</h2>
          <p className="mb-3 text-13 text-ink-2">
            上げた系統ほどよく流れます。0で消えます。
          </p>
          <EqPanel initial={eq} genres={genres} />
        </div>
        {people.length > 0 && (
          <section>
            <h2 className="mb-3 font-bold text-15">音が近い人</h2>
            <ul className="space-y-3.5">
              {people.map((person) => (
                <li key={person.id}>
                  <PersonRow person={person} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {gigs.length > 0 && (
          <section>
            <h2 className="mb-2 flex items-baseline justify-between font-bold text-15">
              近づくライブ
              <Link
                href="/gigs"
                className="font-normal text-13 text-ink-2 underline underline-offset-4 hover:text-ink"
              >
                すべて見る
              </Link>
            </h2>
            <ul>
              {gigs.map((gig) => (
                <li key={gig.id}>
                  <GigLine gig={gig} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </>
  );
}
