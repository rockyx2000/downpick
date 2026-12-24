"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Ban, Flag, Lock, MapPin, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ProfileView } from "@/domain/types";
import { api } from "@/lib/api";
import { formatCount } from "@/lib/time";
import { Avatar } from "@/ui/avatar";
import { Button, ButtonLink } from "@/ui/button";
import { ConfirmDialog, Dialog, useOpen } from "@/ui/dialog";
import { GenreName } from "@/ui/genre-name";
import { heat } from "@/ui/heat";
import { ActionMenu } from "@/ui/menu";
import { RichText } from "@/ui/rich-text";
import { toast, toastError } from "@/ui/toast";
import { FollowButton } from "../people/follow-button";
import { PersonRow } from "../people/person-row";
import { ReportDialog } from "../posts/report-dialog";
import { Lineup } from "./lineup";

export function ProfileHead({ profile }: { profile: ProfileView }) {
  const [listing, setListing] = useState<"followers" | "following" | null>(
    null,
  );
  return (
    <div className="px-4 pt-3 sm:px-0 md:pt-0">
      <div className="flex items-start gap-5 sm:gap-8">
        <Avatar user={profile} size={104} className="max-sm:hidden" />
        <Avatar user={profile} size={80} className="sm:hidden" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="min-w-0 leading-snug">
              <h1 className="flex items-center gap-2 font-extrabold text-28 leading-tight">
                <span className="truncate">{profile.name}</span>
                {profile.isPrivate && (
                  <Lock size={18} aria-label="鍵アカウント" />
                )}
                {profile.isModerator && (
                  <ShieldCheck size={20} aria-label="運営" />
                )}
              </h1>
              <p className="flex flex-wrap gap-x-3 text-13 text-ink-3">
                <span>@{profile.username}</span>
                {profile.followsMe && <span>フォローされています</span>}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-2 max-sm:hidden">
              <HeadActions profile={profile} />
            </div>
          </div>
          <Counts
            profile={profile}
            onList={setListing}
            className="mt-4 max-sm:hidden"
          />
        </div>
      </div>

      {profile.bio && (
        <p className="mt-4 max-w-2xl">
          <RichText text={profile.bio} />
        </p>
      )}
      {profile.location && (
        <p className="mt-1 flex items-center gap-1.5 text-13 text-ink-2">
          <MapPin size={14} aria-hidden="true" />
          {profile.location}
        </p>
      )}
      <Counts
        profile={profile}
        onList={setListing}
        className="mt-4 sm:hidden"
      />
      <div className="mt-4 flex items-center gap-2 sm:hidden">
        <HeadActions profile={profile} />
      </div>

      {profile.genres.length > 0 && (
        <section aria-label="好きなジャンル" className="mt-7">
          <Lineup genres={profile.genres} />
        </section>
      )}
      <div className="mt-6 flex flex-wrap items-start gap-x-10 gap-y-4">
        {profile.closeness !== null && !profile.blocked && (
          <Closeness profile={profile} />
        )}
        {profile.bands.length > 0 && (
          <section className="min-w-0 max-w-xl flex-1 basis-72">
            <h2 className="text-13 text-ink-2">追いかけているバンド</h2>
            <ul className="mt-1 flex flex-wrap gap-x-3.5 gap-y-0.5 font-bold">
              {profile.bands.map((band) => (
                <li key={band.id}>
                  <Link
                    href={`/bands/${band.slug}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {band.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <FollowList
        username={profile.username}
        direction={listing}
        onClose={() => setListing(null)}
      />
    </div>
  );
}

function Counts({
  profile,
  onList,
  className,
}: {
  profile: ProfileView;
  onList: (direction: "followers" | "following") => void;
  className?: string;
}) {
  const { counts, username, locked } = profile;
  const body = (n: number, label: string) => (
    <>
      <b className="tabular text-17">{formatCount(n)}</b>
      <span className="text-13 text-ink-2">{label}</span>
    </>
  );
  const cls = "flex items-baseline gap-1.5";
  const linked = `${cls} underline-offset-4 hover:underline`;
  return (
    <div className={`flex flex-wrap gap-x-6 gap-y-1 ${className ?? ""}`}>
      <span className={cls}>{body(counts.posts, "投稿")}</span>
      <button
        type="button"
        disabled={locked}
        onClick={() => onList("followers")}
        className={linked}
      >
        {body(counts.followers, "フォロワー")}
      </button>
      <button
        type="button"
        disabled={locked}
        onClick={() => onList("following")}
        className={linked}
      >
        {body(counts.following, "フォロー中")}
      </button>
      <Link href={`/u/${username}?tab=gigs`} scroll={false} className={linked}>
        {body(counts.gigs, "参戦")}
      </Link>
    </div>
  );
}

function Closeness({ profile }: { profile: ProfileView }) {
  const level = profile.closeness ?? 0;
  return (
    <section aria-label={`音の近さ ${level}`} className="flex items-end gap-3">
      <span
        className="voice tabular text-64"
        style={{ color: heat(level), fontStretch: "76%", fontWeight: 860 }}
      >
        {level}
      </span>
      <span className="pb-1 leading-snug">
        <span className="block text-13 text-ink-2">音の近さ</span>
        {profile.sharedGenres.length > 0 ? (
          <span className="flex flex-wrap gap-x-3 text-15">
            {profile.sharedGenres.slice(0, 3).map((slug) => (
              <GenreName key={slug} slug={slug} className="py-1" />
            ))}
          </span>
        ) : (
          <span className="block text-13 text-ink-2">
            重なるジャンルはまだありません
          </span>
        )}
      </span>
    </section>
  );
}

function HeadActions({ profile }: { profile: ProfileView }) {
  const router = useRouter();
  const [blocking, setBlocking] = useOpen();
  const [reporting, setReporting] = useOpen();
  const { username } = profile;
  const talk = useMutation({
    mutationFn: async () =>
      (
        await api.conversations.$post({
          json: { userIds: [profile.id], title: null },
        })
      ).json(),
    onSuccess: (room) => router.push(`/messages/${room.id}`),
    onError: toastError,
  });
  const block = useMutation({
    mutationFn: async (on: boolean) => {
      const target = api.people[":username"].block;
      if (on) await target.$put({ param: { username } });
      else await target.$delete({ param: { username } });
    },
    onSuccess: (_, on) => {
      setBlocking(false);
      toast(on ? "ブロックしました。" : "ブロックを解除しました。");
      router.refresh();
    },
    onError: toastError,
  });
  if (profile.isMe) {
    return (
      <ButtonLink href="/settings" variant="outline" size="sm">
        プロフィールを編集
      </ButtonLink>
    );
  }
  if (profile.blocked) {
    return (
      <Button
        size="sm"
        variant="outline"
        busy={block.isPending}
        onClick={() => block.mutate(false)}
      >
        ブロックを解除
      </Button>
    );
  }
  return (
    <>
      <FollowButton
        username={username}
        name={profile.name}
        initial={profile.follow}
      />
      <Button
        size="sm"
        variant="outline"
        busy={talk.isPending}
        onClick={() => talk.mutate()}
      >
        メッセージ
      </Button>
      <ActionMenu
        label={`${profile.name}への操作`}
        actions={[
          {
            label: "通報する",
            icon: Flag,
            onSelect: () => setReporting(true),
          },
          {
            label: "ブロックする",
            icon: Ban,
            danger: true,
            onSelect: () => setBlocking(true),
          },
        ]}
      />
      <ConfirmDialog
        open={blocking}
        onOpenChange={setBlocking}
        title={`${profile.name}さんをブロックしますか`}
        action="ブロックする"
        busy={block.isPending}
        onConfirm={() => block.mutate(true)}
      >
        お互いの投稿とプロフィールが見えなくなり、フォローも外れます。相手には知らされません。
      </ConfirmDialog>
      <ReportDialog
        open={reporting}
        onOpenChange={setReporting}
        target={{ type: "user", id: profile.id }}
      />
    </>
  );
}

function FollowList({
  username,
  direction,
  onClose,
}: {
  username: string;
  direction: "followers" | "following" | null;
  onClose: () => void;
}) {
  const { data: people, isPending } = useQuery({
    queryKey: ["people", username, direction],
    queryFn: async () =>
      (
        await api.people[":username"][":direction{followers|following}"].$get({
          param: { username, direction: direction ?? "followers" },
        })
      ).json(),
    enabled: direction !== null,
  });
  return (
    <Dialog
      open={direction !== null}
      onOpenChange={(open) => !open && onClose()}
      title={direction === "following" ? "フォロー中" : "フォロワー"}
    >
      {isPending ? (
        <p className="py-6 text-center text-13 text-ink-2">読み込み中</p>
      ) : people?.length === 0 ? (
        <p className="py-6 text-center text-13 text-ink-2">まだいません。</p>
      ) : (
        <ul className="space-y-4">
          {people?.map((person) => (
            <li key={person.id}>
              <PersonRow person={person} />
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
