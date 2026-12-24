"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { reportReasonLabel } from "@/domain/moderation";
import type { ReportView } from "@/domain/types";
import { api } from "@/lib/api";
import { postKeys } from "@/lib/post-cache";
import { Button } from "@/ui/button";
import { GenreName } from "@/ui/genre-name";
import { Photo } from "@/ui/photo";
import { TimeAgo } from "@/ui/time-ago";
import { toast, toastError } from "@/ui/toast";

const TARGET = { post: "投稿", comment: "コメント", user: "人" } as const;

/** 通報を1件ずつ見る。同じ対象への通報は、どれか1つを片づけると全部片づく。 */
export function ReportList({ reports }: { reports: ReportView[] }) {
  return (
    <ul className="space-y-4 px-4 sm:px-0">
      {reports.map((report) => (
        <li key={report.id}>
          <Report report={report} />
        </li>
      ))}
    </ul>
  );
}

function Report({ report }: { report: ReportView }) {
  const router = useRouter();
  const client = useQueryClient();
  const [restored, setRestored] = useState(false);
  const { target, targetType, resolution } = report;
  const refresh = () => {
    void client.invalidateQueries({ queryKey: postKeys.all });
    router.refresh();
  };
  const resolve = useMutation({
    mutationFn: async (next: "hidden" | "dismissed") =>
      api.reports[":id"].$put({
        param: { id: report.id },
        json: { resolution: next },
      }),
    onSuccess: (_, next) => {
      toast(
        next === "hidden"
          ? `${TARGET[targetType]}を非表示にしました。`
          : "問題なしとして閉じました。",
      );
      refresh();
    },
    onError: toastError,
  });
  const restore = useMutation({
    mutationFn: async () =>
      api.posts[":id"].restore.$post({ param: { id: report.targetId } }),
    onSuccess: () => {
      setRestored(true);
      toast("投稿を元に戻しました。");
      refresh();
    },
    onError: toastError,
  });

  return (
    <article className="rounded-media bg-surface p-5">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-bold text-17">
          {reportReasonLabel(report.reason)}
        </h2>
        <p className="text-13 text-ink-2">
          {report.reporter.name}からの通報、
          <TimeAgo iso={report.createdAt} />
        </p>
      </header>
      {report.note && <p className="mt-2">「{report.note}」</p>}
      {target ? (
        <Link
          href={target.href}
          className="mt-4 flex gap-4 rounded-control border border-line-strong p-3 hover:border-ink"
        >
          {target.cover?.kind === "image" && (
            <span className="block h-24 w-20 shrink-0 overflow-hidden rounded-chip">
              <Photo media={target.cover} sizes="80px" alt="" />
            </span>
          )}
          <span className="min-w-0 leading-snug">
            <span className="block text-13 text-ink-2">
              {target.author?.name}の{TARGET[targetType]}
            </span>
            {target.genre && (
              <GenreName slug={target.genre} className="mt-1.5 block text-21" />
            )}
            <span className="mt-1.5 line-clamp-3 block">{target.text}</span>
          </span>
        </Link>
      ) : (
        <p className="mt-4 text-13 text-ink-2">
          対象はすでに削除されています。
        </p>
      )}
      <footer className="mt-4 flex flex-wrap items-center gap-2">
        {resolution === null ? (
          <>
            {targetType !== "user" && target && (
              <Button
                variant="danger"
                size="sm"
                disabled={resolve.isPending}
                onClick={() => resolve.mutate("hidden")}
              >
                非表示にする
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={resolve.isPending}
              onClick={() => resolve.mutate("dismissed")}
            >
              問題なし
            </Button>
          </>
        ) : (
          <>
            <span className="text-13 text-ink-2">
              {resolution === "hidden" ? "非表示にしました" : "問題なしでした"}
            </span>
            {resolution === "hidden" && targetType === "post" && !restored && (
              <Button
                variant="outline"
                size="sm"
                busy={restore.isPending}
                onClick={() => restore.mutate()}
              >
                元に戻す
              </Button>
            )}
          </>
        )}
      </footer>
    </article>
  );
}
