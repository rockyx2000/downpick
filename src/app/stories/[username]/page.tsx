import type { Metadata } from "next";
import { Suspense } from "react";
import { StoryViewer } from "@/features/stories/viewer";
import { requireViewer } from "@/server/auth/viewer";
import { orNotFound } from "@/server/page";
import { toUserRef } from "@/server/services/refs";
import { reelOf, storyTray } from "@/server/services/stories";
import { requireReachable } from "@/server/services/users";
import { ButtonLink } from "@/ui/button";
import { Empty } from "@/ui/empty";

export const metadata: Metadata = { title: "ストーリー" };

export default function StoryPage({
  params,
}: PageProps<"/stories/[username]">) {
  return (
    <main id="main">
      <Suspense fallback={<div className="min-h-dvh bg-black" />}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({
  params,
}: Pick<PageProps<"/stories/[username]">, "params">) {
  const viewer = await requireViewer();
  const asked = decodeURIComponent((await params).username);
  const author = orNotFound(() => requireReachable(viewer, asked));
  const { username } = toUserRef(author);
  const reel = reelOf(viewer, author.id);
  if (!reel) {
    return (
      <Empty
        title="ストーリーはもうありません"
        action={<ButtonLink href="/">ホームへ戻る</ButtonLink>}
      >
        24時間たつと消えます。
      </Empty>
    );
  }
  // ホームの列と同じ順で前後の人へ移る。自分の分は流れに混ぜない
  const order = storyTray(viewer)
    .map((r) => r.author.username)
    .filter((name) => name !== viewer.username);
  const at = order.indexOf(username);
  return (
    <StoryViewer
      key={username}
      reel={reel}
      isMine={author.id === viewer.id}
      next={at === -1 ? null : (order[at + 1] ?? null)}
      previous={at > 0 ? order[at - 1] : null}
    />
  );
}
