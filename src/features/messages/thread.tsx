"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { ArrowUp, ImagePlus, LogOut, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  ConversationView,
  MessageView,
  Page,
  Viewer,
} from "@/domain/types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { dateParts, formatClock, formatDate } from "@/lib/time";
import { Avatar } from "@/ui/avatar";
import { IconButton } from "@/ui/button";
import { ConfirmDialog, useOpen } from "@/ui/dialog";
import { inputClass } from "@/ui/field";
import { GenreName } from "@/ui/genre-name";
import { LoadMore } from "@/ui/load-more";
import { ActionMenu } from "@/ui/menu";
import { Photo } from "@/ui/photo";
import { RichText } from "@/ui/rich-text";
import { toastError } from "@/ui/toast";
import { Video } from "@/ui/video";
import { UploadFace, UploadState } from "../composer/media-picker";
import { useUploads } from "../composer/upload";
import { conversationName } from "../posts/share-dialog";
import { addMessage } from "../shell/live";
import { RoomFace } from "./conversation-list";

export function Thread({
  room,
  viewer,
  first,
  back,
}: {
  room: ConversationView;
  viewer: Viewer;
  first: Page<MessageView>;
  back: ReactNode;
}) {
  const client = useQueryClient();
  const { id } = room;
  const query = useInfiniteQuery({
    queryKey: ["messages", id],
    queryFn: async ({ pageParam }) =>
      (
        await api.conversations[":id"].messages.$get({
          param: { id },
          query: pageParam ? { cursor: pageParam } : {},
        })
      ).json(),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    initialData: { pages: [first], pageParams: [undefined] },
  });
  // サーバーは新しい順に返す。読む順(古い順)に並べ直す
  const messages = query.data.pages.flatMap((p) => p.items).reverse();
  const newest = messages.at(-1);
  const newestId = newest && newest.sender.id !== viewer.id ? newest.id : null;

  useEffect(() => {
    // 開いている間に届いた分も、見えているなら読んだことにする
    if (!newestId || document.visibilityState !== "visible") return;
    api.conversations[":id"].read
      .$put({ param: { id } })
      .then(() => client.invalidateQueries({ queryKey: ["conversations"] }))
      .catch(() => {});
  }, [id, newestId, client]);

  const partner = room.isGroup ? null : room.others[0];
  const title = (
    <span className="flex min-w-0 items-center gap-3">
      <RoomFace room={room} size={34} />
      <span className="truncate font-bold text-17">
        {conversationName(room)}
      </span>
    </span>
  );
  return (
    <section
      aria-label={`${conversationName(room)}との会話`}
      className="mb-[calc(-1.5rem-var(--tabbar))] flex h-[calc(100dvh-var(--topbar))] flex-col md:-mb-16 md:h-[calc(100dvh-1.5rem)]"
    >
      <header className="flex h-14 shrink-0 items-center gap-2 border-line border-b px-4 md:-mt-2 sm:px-0">
        {back}
        <h1 className="min-w-0 flex-1">
          {partner ? (
            <Link href={`/u/${partner.username}`} className="block">
              {title}
            </Link>
          ) : (
            title
          )}
        </h1>
        {room.isGroup && <GroupMenu room={room} />}
      </header>
      {/* 外側を逆向きの列にすると、いちばん下から始まり、古い分を足しても位置が動かない */}
      <div
        role="log"
        aria-label="やりとり"
        className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain px-4 sm:px-1"
      >
        <div>
          <LoadMore
            hasMore={query.hasNextPage}
            busy={query.isFetching}
            failed={query.isFetchNextPageError}
            onMore={() => void query.fetchNextPage()}
          />
          {messages.length === 0 && (
            <p className="py-16 text-center text-13 text-ink-2">
              まだメッセージはありません。最初のひとことをどうぞ。
            </p>
          )}
          <ol className="pt-4 pb-3">
            {messages.map((message, i) => (
              <Row
                key={message.id}
                message={message}
                before={messages[i - 1]}
                after={messages[i + 1]}
                isMine={message.sender.id === viewer.id}
                isGroup={room.isGroup}
              />
            ))}
          </ol>
        </div>
      </div>
      <Writer roomId={id} />
    </section>
  );
}

const dayOf = (iso: string): string => {
  const { year, month, day } = dateParts(iso);
  return `${year}-${month}-${day}`;
};
const NEAR_MS = 5 * 60_000;

/** 同じ人が続けて送ったものは、ひとかたまりに見せる。 */
const joined = (a: MessageView | undefined, b: MessageView | undefined) =>
  a !== undefined &&
  b !== undefined &&
  a.sender.id === b.sender.id &&
  Math.abs(Date.parse(a.createdAt) - Date.parse(b.createdAt)) < NEAR_MS;

function Row({
  message,
  before,
  after,
  isMine,
  isGroup,
}: {
  message: MessageView;
  before?: MessageView;
  after?: MessageView;
  isMine: boolean;
  isGroup: boolean;
}) {
  const { sender, body, media, post, createdAt } = message;
  const newDay = !before || dayOf(before.createdAt) !== dayOf(createdAt);
  const isFirst = newDay || !joined(before, message);
  const isLast = !joined(message, after);
  return (
    <>
      {newDay && (
        <li className="py-4 text-center text-12 text-ink-3">
          {formatDate(createdAt)}
        </li>
      )}
      <li
        className={cn(
          "flex items-end gap-2",
          isMine && "flex-row-reverse",
          isFirst && !newDay ? "mt-3.5" : "mt-0.5",
        )}
      >
        {!isMine && (
          <span className="w-8 shrink-0">
            {isLast && (
              <Link href={`/u/${sender.username}`} aria-label={sender.name}>
                <Avatar user={sender} size={30} />
              </Link>
            )}
          </span>
        )}
        <div
          className={cn(
            "flex max-w-[78%] flex-col gap-0.5",
            isMine ? "items-end" : "items-start",
          )}
        >
          {isGroup && !isMine && isFirst && (
            <span className="px-1 text-12 text-ink-2">{sender.name}</span>
          )}
          {isMine && <span className="sr-only">自分</span>}
          {post && <SharedPost post={post} />}
          {!post && !media && !body && (
            <span className="rounded-control border border-line-strong px-3 py-2 text-13 text-ink-2">
              この投稿は見られません
            </span>
          )}
          {media && (
            <span className="block w-60 max-w-full overflow-hidden rounded-media">
              {media.kind === "video" ? (
                <Video media={media} autoPlay={false} />
              ) : (
                <Photo media={media} sizes="240px" className="h-auto" />
              )}
            </span>
          )}
          {body && (
            <span
              className={cn(
                "block rounded-control px-3.5 py-2 leading-relaxed",
                isMine ? "bg-ink text-ground" : "bg-surface",
              )}
            >
              <RichText text={body} />
            </span>
          )}
        </div>
        {isLast && (
          <time
            dateTime={createdAt}
            className="tabular shrink-0 pb-1 text-12 text-ink-3"
          >
            {formatClock(createdAt)}
          </time>
        )}
      </li>
    </>
  );
}

function SharedPost({ post }: { post: NonNullable<MessageView["post"]> }) {
  return (
    <Link
      href={`/p/${post.id}`}
      className="group block w-60 max-w-full overflow-hidden rounded-media bg-surface"
    >
      {post.cover?.kind === "image" && (
        <span className="block aspect-4/3">
          <Photo media={post.cover} sizes="240px" alt="" />
        </span>
      )}
      <span className="block px-3.5 py-3">
        <GenreName slug={post.genre} className="block text-21" />
        <span className="mt-1.5 block text-13 text-ink-2 group-hover:text-ink">
          {post.author.name}の{post.kind === "riff" ? "リフ" : "投稿"}
        </span>
      </span>
    </Link>
  );
}

function Writer({ roomId }: { roomId: string }) {
  const client = useQueryClient();
  const [text, setText] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const uploads = useUploads(1);
  const file = uploads.items[0];
  const ready = file ? file.media !== null : text.trim() !== "";

  const send = useMutation({
    mutationFn: async (json: { body: string; mediaId: string | null }) =>
      (
        await api.conversations[":id"].messages.$post({
          param: { id: roomId },
          json: { ...json, postId: null },
        })
      ).json(),
    onSuccess: (message) => {
      addMessage(client, message);
      if (file) uploads.remove(file.key);
    },
    onError: (error, { body }) => {
      // 書いた文は失わせない
      setText((now) => now || body);
      toastError(error);
    },
  });
  const submit = () => {
    if (!ready || send.isPending) return;
    send.mutate({ body: text.trim(), mediaId: file?.media?.id ?? null });
    setText("");
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // 変換を確定する Enter では送らない。指で打つ端末では改行にする
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.nativeEvent.isComposing) return;
    if (!matchMedia("(pointer: fine)").matches) return;
    event.preventDefault();
    submit();
  };

  return (
    <form
      className="shrink-0 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-0"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {file && (
        <div className="mb-2 flex items-center gap-3">
          <span className="relative block size-16 overflow-hidden rounded-chip">
            <UploadFace item={file} className="object-cover" />
            <UploadState item={file} />
          </span>
          <p className="flex-1 text-13 text-danger">{file.error}</p>
          <IconButton
            icon={X}
            label="写真を外す"
            onClick={() => uploads.remove(file.key)}
          />
        </div>
      )}
      <div className="flex items-end gap-2">
        <IconButton
          icon={ImagePlus}
          label="写真か動画を添える"
          className="mb-1"
          onClick={() => picker.current?.click()}
        />
        <input
          ref={picker}
          type="file"
          accept="image/*,video/*,.heic,.heif"
          aria-label="写真か動画を選ぶ"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            uploads.add([...(event.currentTarget.files ?? [])]);
            event.currentTarget.value = "";
          }}
        />
        <textarea
          rows={1}
          value={text}
          maxLength={2000}
          aria-label="メッセージ"
          placeholder="メッセージを書く"
          onChange={(event) => setText(event.currentTarget.value)}
          onKeyDown={onKeyDown}
          className={cn(
            inputClass,
            "field-sizing-content max-h-40 min-h-11 flex-1 resize-none py-2 leading-relaxed",
          )}
        />
        <button
          type="submit"
          aria-label="送る"
          disabled={!ready}
          className="tap mb-0.5 grid size-10 place-items-center rounded-control bg-ink text-ground disabled:opacity-35"
        >
          <ArrowUp size={20} strokeWidth={2.5} />
        </button>
      </div>
    </form>
  );
}

function GroupMenu({ room }: { room: ConversationView }) {
  const router = useRouter();
  const client = useQueryClient();
  const [leaving, setLeaving] = useOpen();
  const leave = useMutation({
    mutationFn: async () =>
      api.conversations[":id"].membership.$delete({ param: { id: room.id } }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["conversations"] });
      router.push("/messages");
    },
    onError: toastError,
  });
  return (
    <>
      <span className="text-13 text-ink-2">{room.members.length}人</span>
      <ActionMenu
        label="グループの操作"
        actions={[
          {
            label: "グループを抜ける",
            icon: LogOut,
            danger: true,
            onSelect: () => setLeaving(true),
          },
        ]}
      />
      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title="グループを抜けますか"
        action="抜ける"
        busy={leave.isPending}
        onConfirm={() => leave.mutate()}
      >
        これまでのやりとりも見られなくなります。戻るには、もう一度誘ってもらう必要があります。
      </ConfirmDialog>
    </>
  );
}
