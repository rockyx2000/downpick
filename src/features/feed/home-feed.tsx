"use client";

import { startTransition, useEffect, useState, ViewTransition } from "react";
import type { EqLevels } from "@/domain/eq";
import type { FeedTab, Page, PostView } from "@/domain/types";
import { cn } from "@/lib/cn";
import { ButtonLink } from "@/ui/button";
import { Dialog, useOpen } from "@/ui/dialog";
import { Empty } from "@/ui/empty";
import { LoadMore } from "@/ui/load-more";
import { PostCard } from "../posts/post-card";
import { usePosts } from "../posts/use-posts";
import { EqGlyph, EqPanel } from "./eq-panel";
import { useEq } from "./use-eq";

const TABS: { key: FeedTab; label: string }[] = [
  { key: "eq", label: "おすすめ" },
  { key: "following", label: "フォロー中" },
];

export function HomeFeed({
  first,
  eq,
  genres,
}: {
  first: Page<PostView>;
  eq: EqLevels;
  genres: string[];
}) {
  const [tab, setTab] = useState<FeedTab>("eq");
  const [tuning, setTuning] = useOpen();
  const { levels } = useEq(eq);
  return (
    <>
      <div className="mt-5 mb-5 flex items-center gap-4 px-4 sm:gap-5 sm:px-0">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "tap whitespace-nowrap text-17 leading-none",
              tab === key ? "font-extrabold" : "text-ink-3 hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
        {tab === "eq" && (
          <button
            type="button"
            aria-label="フィードEQ"
            onClick={() => setTuning(true)}
            className="tap ml-auto flex items-center gap-2.5 whitespace-nowrap text-13 text-ink-2 hover:text-ink xl:hidden"
          >
            <span className="max-sm:hidden">フィードEQ</span>
            <span className="sm:hidden">EQ</span>
            <EqGlyph levels={levels} />
          </button>
        )}
      </div>
      {tab === "eq" ? (
        <Feed key="eq" tab="eq" first={first} />
      ) : (
        <Feed key="following" tab="following" />
      )}
      <Dialog
        open={tuning}
        onOpenChange={setTuning}
        title="フィードEQ"
        description="上げた系統ほどよく流れます。0にすると出てきません。"
      >
        <EqPanel initial={eq} genres={genres} />
      </Dialog>
    </>
  );
}

const orderOf = (posts: readonly PostView[]) =>
  posts.map((p) => p.id).join(" ");

/**
 * 並びが変わるときだけ、画面遷移の仕組みで投稿をすべらせる。
 * メロイックの増減のような中身の変化は、待たせずにそのまま出す。
 */
function useSmoothOrder(posts: PostView[]): PostView[] {
  const [shown, setShown] = useState(posts);
  const order = orderOf(posts);
  const settled = orderOf(shown) === order;
  useEffect(() => {
    if (!settled) startTransition(() => setShown(posts));
  }, [settled, posts]);
  return settled ? posts : shown;
}

function Feed({ tab, first }: { tab: FeedTab; first?: Page<PostView> }) {
  const { posts, isPending, more } = usePosts({ type: "feed", tab }, first);
  const shown = useSmoothOrder(posts);
  if (isPending) return <FeedSkeleton />;
  if (posts.length === 0) {
    return tab === "eq" ? (
      <Empty title="何も聞こえません">
        EQがすべて0か、とても低くなっています。どれか1つを上げてみてください。
      </Empty>
    ) : (
      <Empty
        title="まだ静かです"
        action={<ButtonLink href="/explore">人を探す</ButtonLink>}
      >
        フォローした人の投稿が、新しい順にここへ並びます。
      </Empty>
    );
  }
  return (
    <>
      <div className="space-y-9">
        {shown.map((post, i) => (
          <ViewTransition key={post.id}>
            <div>
              <PostCard post={post} eager={i === 0} />
            </div>
          </ViewTransition>
        ))}
      </div>
      <LoadMore {...more} />
      {!more.hasMore && (
        <p className="py-12 text-center text-13 text-ink-3">
          ここまで全部見ました。
        </p>
      )}
    </>
  );
}

export function FeedSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-9">
      {[1, 0.8].map((ratio) => (
        <div key={ratio}>
          <div className="mb-3 flex items-center gap-3 px-4 sm:px-0">
            <span className="pick-mask h-11 w-9.5 bg-line" />
            <span className="skeleton h-4 w-32" />
          </div>
          <div className="bg-line" style={{ aspectRatio: ratio }} />
          <div className="space-y-3 px-4 pt-4 sm:px-0">
            <span className="skeleton block h-7 w-40" />
            <span className="skeleton block h-4 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
