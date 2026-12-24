"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  Flag,
  MessageCircle,
  Music,
  Pencil,
  Send,
  Ticket,
  Trash2,
  UserMinus,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { PostView } from "@/domain/types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { patchPost, postKeys, removePosts } from "@/lib/post-cache";
import { formatCount } from "@/lib/time";
import { useFollow } from "@/lib/use-follow";
import { Avatar } from "@/ui/avatar";
import { ConfirmDialog, Dialog, useOpen } from "@/ui/dialog";
import { GenreLink } from "@/ui/genre-name";
import { ActionMenu } from "@/ui/menu";
import { RichText } from "@/ui/rich-text";
import { TimeAgo } from "@/ui/time-ago";
import { toast, toastError } from "@/ui/toast";
import { Comments } from "../comments/comments";
import { HornButton } from "../horns/button";
import { useHorns } from "../horns/use-horns";
import { FollowButton } from "../people/follow-button";
import { RiffCard } from "../riffs/riff-card";
import { Carousel } from "./carousel";
import { EditDialog } from "./edit-dialog";
import { ReportDialog } from "./report-dialog";
import { ShareDialog } from "./share-dialog";

const LONG = 140;

export function PostCard({
  post,
  eager = false,
  detail = false,
}: {
  post: PostView;
  /** 最初の画面に入る写真は、すぐ読み込む */
  eager?: boolean;
  /** 投稿の個別ページ。本文を畳まず、コメントは下に続ける */
  detail?: boolean;
}) {
  const setLevel = useHorns(post);
  return (
    <article
      aria-label={`${post.author.name}の投稿`}
      className="scroll-mt-20 pb-2"
    >
      <Header post={post} />
      {post.hidden && (
        <p className="mx-4 mb-3 rounded-control border border-line-strong px-3 py-2 text-13 sm:mx-0">
          運営がこの投稿を非表示にしました。いまはあなたにだけ見えています。
        </p>
      )}
      {post.riff ? (
        <RiffCard riffId={post.id} riff={post.riff} mixer={detail} />
      ) : (
        <Carousel
          media={post.media}
          eager={eager}
          onDoubleTap={() => setLevel(11)}
        />
      )}
      <div className="px-4 pt-4 sm:px-0">
        <p className="text-28 leading-none">
          <GenreLink slug={post.genre} />
        </p>
        <Caption text={post.caption} open={detail} />
        <Extras post={post} />
        <Actions post={post} detail={detail} />
      </div>
    </article>
  );
}

function Header({ post }: { post: PostView }) {
  const { author } = post;
  const client = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const follow = useFollow(
    author.username,
    post.following ? "accepted" : "none",
  );
  const [editing, setEditing] = useOpen();
  const [removing, setRemoving] = useOpen();
  const [reporting, setReporting] = useOpen();
  const remove = useMutation({
    mutationFn: async () =>
      api.posts[":id"].$delete({ param: { id: post.id } }),
    onSuccess: () => {
      setRemoving(false);
      removePosts(client, (p) => p.id === post.id);
      void client.invalidateQueries({ queryKey: postKeys.all });
      toast("投稿を削除しました。");
      if (pathname === `/p/${post.id}`) router.push(`/u/${author.username}`);
    },
    onError: toastError,
  });
  return (
    <header className="flex items-center gap-3 px-4 pb-3 sm:px-0">
      <Link href={`/u/${author.username}`} tabIndex={-1} className="shrink-0">
        <Avatar user={author} size={38} />
      </Link>
      <div className="min-w-0 flex-1 leading-snug">
        <Link
          href={`/u/${author.username}`}
          className="block truncate font-bold text-15 underline-offset-4 hover:underline"
        >
          {author.name}
        </Link>
        <p className="flex gap-2.5 truncate text-13 text-ink-3">
          <Link
            href={`/p/${post.id}`}
            className="shrink-0 underline-offset-4 hover:underline"
          >
            <TimeAgo iso={post.createdAt} />
          </Link>
          {post.edited && <span className="shrink-0">編集済み</span>}
          {post.reason && <span className="truncate">{post.reason}</span>}
        </p>
      </div>
      {!post.isMine && follow.state === "none" && (
        <FollowButton
          username={author.username}
          name={author.name}
          initial="none"
        />
      )}
      <ActionMenu
        label="投稿の操作"
        actions={[
          post.isMine && {
            label: "編集する",
            icon: Pencil,
            onSelect: () => setEditing(true),
          },
          post.isMine && {
            label: "削除する",
            icon: Trash2,
            danger: true,
            onSelect: () => setRemoving(true),
          },
          !post.isMine &&
            follow.state !== "none" && {
              label: "フォローをやめる",
              icon: UserMinus,
              onSelect: () => follow.setFollowing(false),
            },
          !post.isMine && {
            label: "通報する",
            icon: Flag,
            onSelect: () => setReporting(true),
          },
        ]}
      />
      {post.isMine && editing && (
        <EditDialog post={post} open={editing} onOpenChange={setEditing} />
      )}
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title="投稿を削除しますか"
        action="削除する"
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
      >
        コメントとメロイックも消えます。元には戻せません。
        {post.riff &&
          post.riff.stackedBy > 0 &&
          "上に重ねられたリフは残りますが、この層の音は抜けます。"}
      </ConfirmDialog>
      <ReportDialog
        open={reporting}
        onOpenChange={setReporting}
        target={{ type: "post", id: post.id }}
      />
    </header>
  );
}

function Caption({ text, open }: { text: string; open: boolean }) {
  const long = !open && (text.length > LONG || text.split("\n").length > 4);
  const [folded, setFolded] = useState(long);
  if (!text) return null;
  return (
    <div className="mt-2.5">
      <p className={cn(folded && "line-clamp-3")}>
        <RichText text={text} />
      </p>
      {folded && (
        <button
          type="button"
          onClick={() => setFolded(false)}
          className="tap text-13 text-ink-2 underline underline-offset-4 hover:text-ink"
        >
          続きを読む
        </button>
      )}
    </div>
  );
}

function Extras({ post }: { post: PostView }) {
  const { track, gig, bands } = post;
  const others = bands.filter((b) => b.name !== track?.artist);
  if (!track && !gig && others.length === 0) return null;
  const artist = bands.find((b) => b.name === track?.artist);
  return (
    <ul className="mt-2.5 space-y-1 text-13 text-ink-2">
      {track && (
        <li className="flex items-center gap-2">
          <Music size={15} aria-hidden="true" className="shrink-0" />
          <span className="truncate">
            <span className="sr-only">聴いている曲 </span>
            <b className="text-ink">{track.title}</b>
            {track.artist && (
              <>
                {" / "}
                {artist ? (
                  <Link
                    href={`/bands/${artist.slug}`}
                    className="underline-offset-4 hover:text-ink hover:underline"
                  >
                    {track.artist}
                  </Link>
                ) : (
                  track.artist
                )}
              </>
            )}
          </span>
        </li>
      )}
      {gig && (
        <li className="flex items-center gap-2">
          <Ticket size={15} aria-hidden="true" className="shrink-0" />
          <Link
            href={`/gigs/${gig.id}`}
            className="truncate underline-offset-4 hover:text-ink hover:underline"
          >
            {gig.title}
          </Link>
        </li>
      )}
      {others.length > 0 && (
        <li className="flex flex-wrap gap-x-3 gap-y-1">
          {others.map((band) => (
            <Link
              key={band.id}
              href={`/bands/${band.slug}`}
              className="font-bold underline-offset-4 hover:text-ink hover:underline"
            >
              {band.name}
            </Link>
          ))}
        </li>
      )}
    </ul>
  );
}

const actionClass =
  "tap flex h-9 items-center gap-1.5 rounded-control px-1.5 text-15 hover:bg-line";

function Actions({ post, detail }: { post: PostView; detail: boolean }) {
  const client = useQueryClient();
  const [commenting, setCommenting] = useOpen();
  const [sharing, setSharing] = useOpen();
  const save = useMutation({
    mutationFn: async (saved: boolean) => {
      const target = api.posts[":id"].save;
      if (saved) await target.$put({ param: { id: post.id } });
      else await target.$delete({ param: { id: post.id } });
    },
    onMutate: (saved) => patchPost(client, post.id, (p) => ({ ...p, saved })),
    onSuccess: () => client.invalidateQueries({ queryKey: postKeys.saved }),
    onError: (error, saved) => {
      patchPost(client, post.id, (p) => ({ ...p, saved: !saved }));
      toastError(error);
    },
  });
  const comments = (
    <>
      <MessageCircle size={23} strokeWidth={1.75} aria-hidden="true" />
      <span className="tabular font-bold">
        {formatCount(post.commentCount)}
      </span>
    </>
  );
  return (
    <div className="mt-2 flex items-center gap-3">
      <HornButton post={post} />
      {detail ? (
        <a
          href="#comments"
          aria-label={`コメント${post.commentCount}件`}
          className={actionClass}
        >
          {comments}
        </a>
      ) : (
        <button
          type="button"
          aria-label={`コメント${post.commentCount}件`}
          onClick={() => setCommenting(true)}
          className={actionClass}
        >
          {comments}
        </button>
      )}
      <button
        type="button"
        aria-label="共有する"
        onClick={() => setSharing(true)}
        className={actionClass}
      >
        <Send size={21} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label={post.saved ? "保存をやめる" : "保存する"}
        aria-pressed={post.saved}
        onClick={() => save.mutate(!post.saved)}
        className={cn(actionClass, "-mr-1.5 ml-auto")}
      >
        <Bookmark
          size={23}
          strokeWidth={1.75}
          fill={post.saved ? "currentColor" : "none"}
          aria-hidden="true"
        />
      </button>
      <Dialog
        open={commenting}
        onOpenChange={setCommenting}
        title={`コメント${post.commentCount}件`}
      >
        {commenting && <Comments post={post} className="bg-raised" />}
      </Dialog>
      <ShareDialog open={sharing} onOpenChange={setSharing} postId={post.id} />
    </div>
  );
}
