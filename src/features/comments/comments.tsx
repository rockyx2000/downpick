"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Flag, Trash2, X } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useRef, useState } from "react";
import type { CommentView, PostView } from "@/domain/types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { patchPost } from "@/lib/post-cache";
import { Avatar } from "@/ui/avatar";
import { IconButton } from "@/ui/button";
import { useOpen } from "@/ui/dialog";
import { inputClass } from "@/ui/field";
import { HornsIcon } from "@/ui/icons";
import { ActionMenu } from "@/ui/menu";
import { RichText } from "@/ui/rich-text";
import { TimeAgo } from "@/ui/time-ago";
import { toastError } from "@/ui/toast";
import { ReportDialog } from "../posts/report-dialog";

const keyOf = (postId: string) => ["comments", postId] as const;

export function Comments({
  post,
  initial,
  className,
}: {
  post: PostView;
  initial?: CommentView[];
  className?: string;
}) {
  const client = useQueryClient();
  const [replyTo, setReplyTo] = useState<CommentView | null>(null);
  const [text, setText] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const { data: comments, isPending } = useQuery({
    queryKey: keyOf(post.id),
    queryFn: async () =>
      (await api.posts[":id"].comments.$get({ param: { id: post.id } })).json(),
    initialData: initial,
  });
  const change = (edit: (list: CommentView[]) => CommentView[]) => {
    client.setQueryData<CommentView[]>(
      keyOf(post.id),
      (list) => list && edit(list),
    );
  };
  const add = useMutation({
    mutationFn: async () =>
      (
        await api.posts[":id"].comments.$post({
          param: { id: post.id },
          json: { body: text, parentId: replyTo?.id ?? null },
        })
      ).json(),
    onSuccess: (comment) => {
      change((list) => [...list, comment]);
      patchPost(client, post.id, (p) => ({
        ...p,
        commentCount: p.commentCount + 1,
      }));
      setText("");
      setReplyTo(null);
    },
    onError: toastError,
  });
  const remove = useMutation({
    mutationFn: async (id: string) =>
      api.comments[":id"].$delete({ param: { id } }),
    onSuccess: (_, id) => {
      const gone = (comments ?? []).filter(
        (c) => c.id === id || c.parentId === id,
      ).length;
      change((list) => list.filter((c) => c.id !== id && c.parentId !== id));
      patchPost(client, post.id, (p) => ({
        ...p,
        commentCount: Math.max(0, p.commentCount - gone),
      }));
    },
    onError: toastError,
  });
  const horn = useMutation({
    mutationFn: async ({ id, horned }: CommentView) => {
      const target = api.comments[":id"].horn;
      if (horned) await target.$delete({ param: { id } });
      else await target.$put({ param: { id } });
    },
    onMutate: ({ id }) => {
      change((list) => list.map((c) => (c.id === id ? flipped(c) : c)));
    },
    onError: (error, { id }) => {
      change((list) => list.map((c) => (c.id === id ? flipped(c) : c)));
      toastError(error);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim() && !add.isPending) add.mutate();
  };
  const roots = comments?.filter((c) => !c.parentId) ?? [];
  const row = (comment: CommentView) => (
    <Comment
      key={comment.id}
      comment={comment}
      canReply={!post.commentsOff}
      onReply={() => {
        setReplyTo(comment);
        field.current?.focus();
      }}
      onHorn={() => horn.mutate(comment)}
      onRemove={() => remove.mutate(comment.id)}
    />
  );

  return (
    <section aria-label="コメント" className={className}>
      {isPending ? (
        <div className="space-y-4 py-2">
          {[70, 45, 60].map((w) => (
            <div key={w} className="flex gap-3">
              <span className="skeleton h-9 w-8" />
              <span className="skeleton h-9" style={{ width: `${w}%` }} />
            </div>
          ))}
        </div>
      ) : roots.length === 0 ? (
        <p className="py-6 text-center text-13 text-ink-2">
          {post.commentsOff
            ? "この投稿はコメントを受け付けていません。"
            : "まだコメントはありません。最初のひとことをどうぞ。"}
        </p>
      ) : (
        <ul className="space-y-4 py-2">
          {roots.map((comment) => (
            <li key={comment.id}>
              {row(comment)}
              {comments?.some((c) => c.parentId === comment.id) && (
                <ul className="mt-3 ml-5 space-y-3 border-line border-l pl-5">
                  {comments
                    .filter((c) => c.parentId === comment.id)
                    .map((reply) => (
                      <li key={reply.id}>{row(reply)}</li>
                    ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      {!post.commentsOff && (
        <form
          onSubmit={submit}
          className="sticky bottom-0 bg-inherit pt-2 pb-1"
        >
          {replyTo && (
            <p className="mb-1 flex items-center gap-1 text-13 text-ink-2">
              <span className="truncate">{replyTo.author.name}に返信</span>
              <IconButton
                icon={X}
                size={14}
                label="返信をやめる"
                className="size-6"
                onClick={() => setReplyTo(null)}
              />
            </p>
          )}
          <div className="relative">
            <textarea
              ref={field}
              value={text}
              rows={1}
              maxLength={1000}
              aria-label="コメントを書く"
              placeholder="コメントを書く"
              onChange={(event) => setText(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  (event.metaKey || event.ctrlKey) &&
                  !event.nativeEvent.isComposing
                ) {
                  submit(event);
                }
              }}
              className={cn(
                inputClass,
                "field-sizing-content block max-h-40 min-h-11 resize-none py-2 pr-12",
              )}
            />
            <button
              type="submit"
              aria-label="コメントを送る"
              disabled={!text.trim() || add.isPending}
              className="absolute right-1.5 bottom-1.5 grid size-8 place-items-center rounded-control bg-ink text-ground disabled:opacity-30"
            >
              <ArrowUp size={18} />
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

const flipped = (c: CommentView): CommentView => ({
  ...c,
  horned: !c.horned,
  horns: c.horns + (c.horned ? -1 : 1),
});

function Comment({
  comment,
  canReply,
  onReply,
  onHorn,
  onRemove,
}: {
  comment: CommentView;
  canReply: boolean;
  onReply: () => void;
  onHorn: () => void;
  onRemove: () => void;
}) {
  const [reporting, setReporting] = useOpen();
  const { author } = comment;
  return (
    <div className="flex gap-3">
      <Link href={`/u/${author.username}`} tabIndex={-1} className="shrink-0">
        <Avatar user={author} size={32} />
      </Link>
      <div className="min-w-0 flex-1 leading-snug">
        <p className="flex items-baseline gap-2">
          <Link
            href={`/u/${author.username}`}
            className="truncate font-bold text-13 underline-offset-4 hover:underline"
          >
            {author.name}
          </Link>
          <TimeAgo
            iso={comment.createdAt}
            className="shrink-0 text-12 text-ink-3"
          />
        </p>
        <p className="mt-0.5 text-15 leading-relaxed">
          <RichText text={comment.body} />
        </p>
        <div className="mt-1 flex items-center gap-4 text-13 text-ink-2">
          <button
            type="button"
            aria-pressed={comment.horned}
            aria-label={`このコメントにメロイックを返す。いま${comment.horns}`}
            onClick={onHorn}
            className={cn(
              "tap flex items-center gap-1 hover:text-ink",
              comment.horned && "font-bold text-ink",
            )}
          >
            <HornsIcon size={16} filled={comment.horned} />
            {comment.horns > 0 && (
              <span className="tabular">{comment.horns}</span>
            )}
          </button>
          {canReply && (
            <button
              type="button"
              onClick={onReply}
              className="tap hover:text-ink"
            >
              返信
            </button>
          )}
        </div>
      </div>
      <ActionMenu
        label={`${author.name}のコメントの操作`}
        actions={[
          comment.canDelete && {
            label: "削除する",
            icon: Trash2,
            danger: true,
            onSelect: onRemove,
          },
          !comment.isMine && {
            label: "通報する",
            icon: Flag,
            onSelect: () => setReporting(true),
          },
        ]}
      />
      <ReportDialog
        open={reporting}
        onOpenChange={setReporting}
        target={{ type: "comment", id: comment.id }}
      />
    </div>
  );
}
