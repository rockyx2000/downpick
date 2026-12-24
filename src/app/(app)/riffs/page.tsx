import { Mic } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { MAX_LAYERS, RIFF_MAX_MS } from "@/domain/riffs";
import { FeedSkeleton } from "@/features/feed/home-feed";
import { PostList } from "@/features/posts/post-list";
import { requireViewer } from "@/server/auth/viewer";
import { byKind, listPosts } from "@/server/services/posts";
import { ButtonLink } from "@/ui/button";
import { Empty } from "@/ui/empty";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "リフ" };

export default function RiffsPage() {
  return (
    <div className="mx-auto max-w-[37.5rem]">
      <PageHeader title="リフ" className="mb-1">
        <ButtonLink href="/new?type=riff" size="sm">
          <Mic size={16} aria-hidden="true" />
          リフを録る
        </ButtonLink>
      </PageHeader>
      <p className="mb-6 px-4 text-ink-2 sm:px-0">
        {`${RIFF_MAX_MS / 1000}秒までの断片を持ち寄る場所です。「重ねる」を押すと、その音に合わせて録った自分のパートが上に乗ります。${MAX_LAYERS}層まで積めます。`}
      </p>
      <Suspense fallback={<FeedSkeleton />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const viewer = await requireViewer();
  return (
    <PostList
      source={{ type: "list", filter: { kind: "riff" } }}
      first={listPosts(viewer.id, byKind("riff"))}
      empty={
        <Empty
          title="まだリフがありません"
          action={<ButtonLink href="/new?type=riff">リフを録る</ButtonLink>}
        >
          最初の1本が、誰かのベースを呼びます。
        </Empty>
      }
    />
  );
}
