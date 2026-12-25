import { and } from "drizzle-orm";
import { Lock } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import type { ProfileView, Viewer } from "@/domain/types";
import { GigHistory } from "@/features/gigs/gig-list";
import { GridSkeleton, PostGrid } from "@/features/posts/post-grid";
import { ProfileHead } from "@/features/profile/profile-head";
import { VestTab } from "@/features/profile/vest-tab";
import { requireViewer } from "@/server/auth/viewer";
import { orNotFound } from "@/server/page";
import { gigsOfUser } from "@/server/services/gigs";
import {
  byAuthor,
  byKind,
  listPosts,
  listSaved,
} from "@/server/services/posts";
import { getProfile } from "@/server/services/users";
import { getVest, patchSources } from "@/server/services/vest";
import { ButtonLink } from "@/ui/button";
import { Empty } from "@/ui/empty";
import { LinkTabs } from "@/ui/link-tabs";

export const metadata: Metadata = { title: "プロフィール" };

const TABS = [
  { key: "posts", label: "投稿" },
  { key: "riffs", label: "リフ" },
  { key: "vest", label: "パッチGジャン" },
  { key: "gigs", label: "参戦記録" },
  { key: "saved", label: "保存" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default function ProfilePage(props: PageProps<"/u/[username]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<ProfileSkeleton />}>
        <Profile {...props} />
      </Suspense>
    </div>
  );
}

async function Profile({ params, searchParams }: PageProps<"/u/[username]">) {
  const viewer = await requireViewer();
  const asked = decodeURIComponent((await params).username);
  const profile = orNotFound(() => getProfile(viewer, asked));
  const { username } = profile;
  const wanted = (await searchParams).tab;
  const tabs = TABS.filter((t) => t.key !== "saved" || profile.isMe);
  const tab = tabs.find((t) => t.key === wanted)?.key ?? "posts";
  return (
    <>
      <ProfileHead key={username} profile={profile} />
      {profile.locked ? (
        <div className="mt-8 border-line border-t">
          <Empty
            title={
              profile.blocked ? "ブロック中です" : "このアカウントは非公開です"
            }
            action={
              <Lock size={24} className="text-ink-3" aria-hidden="true" />
            }
          >
            {profile.blocked
              ? "解除すると、投稿が見えるようになります。"
              : "フォローを申請して承認されると、投稿が見えるようになります。"}
          </Empty>
        </div>
      ) : (
        <>
          <LinkTabs
            label="プロフィールの内容"
            className="mt-9 mb-4"
            current={tab}
            tabs={tabs.map((t) => ({
              ...t,
              href:
                t.key === "posts"
                  ? `/u/${username}`
                  : `/u/${username}?tab=${t.key}`,
            }))}
          />
          <Content key={`${username}:${tab}`} {...{ tab, viewer, profile }} />
        </>
      )}
    </>
  );
}

function Content({
  tab,
  viewer,
  profile,
}: {
  tab: Tab;
  viewer: Viewer;
  profile: ProfileView;
}) {
  const { username, isMe, name } = profile;
  const post = isMe && <ButtonLink href="/new">投稿する</ButtonLink>;
  switch (tab) {
    case "posts":
    case "riffs": {
      const kind = tab === "riffs" ? "riff" : undefined;
      return (
        <PostGrid
          source={{ type: "list", filter: { author: username, kind } }}
          first={listPosts(
            viewer.id,
            and(byAuthor(profile.id), kind && byKind(kind)),
          )}
          empty={
            <Empty
              title={kind ? "まだリフがありません" : "まだ投稿がありません"}
              action={post}
            >
              {isMe
                ? "写真、動画、リフ。最初の1つをどうぞ。"
                : `${name}さんが投稿すると、ここに並びます。`}
            </Empty>
          }
        />
      );
    }
    case "vest":
      return (
        <VestTab
          patches={getVest(profile.id)}
          sources={isMe ? patchSources(viewer) : null}
          name={name}
        />
      );
    case "gigs": {
      const gigs = gigsOfUser(viewer, profile.id);
      return gigs.length > 0 ? (
        <GigHistory gigs={gigs} />
      ) : (
        <Empty
          title="まだ記録がありません"
          action={isMe && <ButtonLink href="/gigs">ライブを探す</ButtonLink>}
        >
          ライブのページで「行く」を押すと、終わったあとここに残ります。
        </Empty>
      );
    }
    case "saved":
      return (
        <PostGrid
          source={{ type: "saved" }}
          first={listSaved(viewer.id)}
          empty={
            <Empty title="保存した投稿はありません">
              投稿の右下のしおりを押すと、ここに集まります。見られるのは自分だけです。
            </Empty>
          }
        />
      );
  }
}

function ProfileSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="mb-10 flex gap-8 px-4 pt-3 sm:px-0 md:pt-0">
        <span className="pick-mask h-[7.5rem] w-26 bg-line" />
        <div className="flex-1 space-y-3 pt-2">
          <span className="skeleton block h-8 w-44" />
          <span className="skeleton block h-4 w-64" />
        </div>
      </div>
      <GridSkeleton />
    </div>
  );
}
