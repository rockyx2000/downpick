import type { Metadata } from "next";
import { type ReactNode, Suspense } from "react";
import { BlockedList, SignOut } from "@/features/settings/account";
import { GenresForm } from "@/features/settings/genres-form";
import { ProfileForm } from "@/features/settings/profile-form";
import { ThemePicker } from "@/features/settings/theme-picker";
import { requireViewer } from "@/server/auth/viewer";
import { favoriteGenres } from "@/server/services/feed";
import { getProfile, listBlocked } from "@/server/services/users";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "設定" };

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="設定" className="mb-2" />
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const viewer = await requireViewer();
  const genres = favoriteGenres(viewer.id);
  return (
    <div className="divide-y divide-line px-4 sm:px-0">
      <Block title="プロフィール">
        <ProfileForm profile={getProfile(viewer, viewer.username)} />
      </Block>
      <Block
        title="好きなジャンル"
        note="上にあるものほど、プロフィールで大きく組まれます。おすすめと「音の近さ」にも使います。"
      >
        <GenresForm key={genres.join()} initial={genres} />
      </Block>
      <Block title="配色">
        <ThemePicker />
      </Block>
      <Block
        title="ブロックしている人"
        note="お互いの投稿とプロフィールが見えません。"
      >
        <BlockedList initial={listBlocked(viewer)} />
      </Block>
      <Block title="ログアウト">
        <SignOut />
      </Block>
    </div>
  );
}

function Block({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-x-10 gap-y-4 py-8 md:grid-cols-[14rem_minmax(0,1fr)]">
      <div>
        <h2 className="font-bold text-17">{title}</h2>
        {note && <p className="mt-1 text-13 text-ink-2">{note}</p>}
      </div>
      <div className="max-w-lg">{children}</div>
    </section>
  );
}
