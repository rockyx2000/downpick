"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { AudioLines } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { HORN_WORDS } from "@/domain/horns";
import type { NotificationView, Page } from "@/domain/types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Avatar } from "@/ui/avatar";
import { Button } from "@/ui/button";
import { Empty } from "@/ui/empty";
import { heat } from "@/ui/heat";
import { LoadMore } from "@/ui/load-more";
import { Photo } from "@/ui/photo";
import { TimeAgo } from "@/ui/time-ago";
import { toastError } from "@/ui/toast";
import { FollowButton } from "../people/follow-button";

const DAY = 86_400_000;
const PERIODS = [
  { label: "今日", within: DAY },
  { label: "今週", within: 7 * DAY },
  { label: "それより前", within: Number.POSITIVE_INFINITY },
];

export function NotificationList({
  first,
  openedAt,
}: {
  first: Page<NotificationView>;
  /** 期間分けの基準。サーバーと画面で境目がずれないように渡してもらう */
  openedAt: number;
}) {
  const client = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: ["notifications"],
    queryFn: async ({ pageParam }) =>
      (
        await api.notifications.$get({
          query: pageParam ? { cursor: pageParam } : {},
        })
      ).json(),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    initialData: { pages: [first], pageParams: [undefined] },
  });
  const items = query.data.pages.flatMap((p) => p.items);
  const newest = items[0]?.id;

  useEffect(() => {
    // 開いたら読んだことにする。未読の印は、この画面を見ている間は残す
    if (!newest) return;
    api.notifications.read
      .$put()
      .then(async (r) => client.setQueryData(["unread"], await r.json()))
      .catch(() => {});
  }, [newest, client]);

  if (items.length === 0) {
    return (
      <Empty title="まだ通知はありません">
        メロイック、コメント、フォロー、リフの重ね録りがあると、ここに届きます。
      </Empty>
    );
  }
  let from = 0;
  return (
    <>
      <div className="space-y-7">
        {PERIODS.map(({ label, within }) => {
          const list = items.filter((n) => {
            const age = openedAt - Date.parse(n.createdAt);
            return age < within && age >= from;
          });
          from = within;
          if (list.length === 0) return null;
          return (
            <section key={label}>
              <h2 className="mb-1 px-4 font-bold text-15 sm:px-0">{label}</h2>
              <ul>
                {list.map((item) => (
                  <li key={item.id}>
                    <Item item={item} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <LoadMore
        hasMore={query.hasNextPage}
        busy={query.isFetching}
        failed={query.isFetchNextPageError}
        onMore={() => void query.fetchNextPage()}
      />
    </>
  );
}

function sentence({ type, level, post }: NotificationView): ReactNode {
  const what = post?.kind === "riff" ? "リフ" : "投稿";
  switch (type) {
    case "horns":
      return (
        <>
          が{what}にメロイック
          <b className="tabular" style={{ color: heat(level ?? 0) }}>
            {level}
          </b>
          。{HORN_WORDS[level ?? 0]}
        </>
      );
    case "comment":
      return `が${what}にコメントしました`;
    case "reply":
      return "が返信しました";
    case "mention":
      return "があなたの名前を出しました";
    case "follow":
      return "がフォローしました";
    case "follow_request":
      return "がフォローを申請しています";
    case "follow_accepted":
      return "がフォローを承認しました";
    case "layer":
      return "があなたのリフに重ねました";
  }
}

function Item({ item }: { item: NotificationView }) {
  const { actor, post, comment, type } = item;
  const profile = `/u/${actor.username}`;
  const href = post ? `/p/${post.id}${comment ? "#comments" : ""}` : profile;
  return (
    <div
      className={cn(
        "relative flex items-center gap-3 px-4 py-2.5 sm:-mx-3 sm:rounded-control sm:px-3",
        item.unread && "bg-surface",
      )}
    >
      <Link href={profile} tabIndex={-1} className="shrink-0">
        <Avatar user={actor} size={42} />
      </Link>
      <div className="min-w-0 flex-1 leading-snug">
        <p>
          <Link
            href={profile}
            className="relative z-10 font-bold underline-offset-4 hover:underline"
          >
            {actor.name}
          </Link>
          {/* 行のどこを押しても、いちばん見たいところへ行けるようにする */}
          <Link href={href} className="after:absolute after:inset-0">
            {sentence(item)}
          </Link>
          {item.unread && <span className="sr-only">(未読)</span>}
        </p>
        {comment && (
          <p className="line-clamp-2 text-13 text-ink-2">「{comment}」</p>
        )}
        <TimeAgo iso={item.createdAt} className="text-12 text-ink-3" />
      </div>
      <div className="relative z-10 shrink-0">
        {type === "follow_request" ? (
          <Answer username={actor.username} />
        ) : type === "follow" ? (
          <FollowButton
            username={actor.username}
            name={actor.name}
            initial={item.follow}
          />
        ) : (
          post && (
            <Link href={href} tabIndex={-1} aria-hidden="true">
              <span className="grid h-14 w-12 place-items-center overflow-hidden rounded-chip bg-line">
                {post.cover?.kind === "image" ? (
                  <Photo media={post.cover} sizes="48px" alt="" />
                ) : (
                  <AudioLines size={22} className="text-ink-2" />
                )}
              </span>
            </Link>
          )
        )}
      </div>
    </div>
  );
}

/** 鍵アカウントへのフォロー申請に答える。 */
function Answer({ username }: { username: string }) {
  const client = useQueryClient();
  const [answered, setAnswered] = useState<boolean | null>(null);
  const answer = useMutation({
    mutationFn: async (accept: boolean) =>
      api.people[":username"].request.$put({
        param: { username },
        json: { accept },
      }),
    onSuccess: (_, accept) => {
      setAnswered(accept);
      void client.invalidateQueries({ queryKey: ["people"] });
    },
    onError: toastError,
  });
  if (answered !== null) {
    return (
      <span className="text-13 text-ink-2">
        {answered ? "承認しました" : "断りました"}
      </span>
    );
  }
  return (
    <span className="flex gap-1.5">
      <Button
        size="sm"
        busy={answer.isPending}
        onClick={() => answer.mutate(true)}
      >
        承認する
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={answer.isPending}
        onClick={() => answer.mutate(false)}
      >
        断る
      </Button>
    </span>
  );
}
