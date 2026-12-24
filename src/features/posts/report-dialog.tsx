"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { REPORT_REASONS, type ReportReason } from "@/domain/moderation";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { TextArea } from "@/ui/field";
import { toast, toastError } from "@/ui/toast";

export function ReportDialog({
  open,
  onOpenChange,
  target,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: { type: "post" | "comment" | "user"; id: string };
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const send = useMutation({
    mutationFn: async (key: ReportReason) =>
      api.reports.$post({
        json: {
          targetType: target.type,
          targetId: target.id,
          reason: key,
          note,
        },
      }),
    onSuccess: () => {
      onOpenChange(false);
      setReason(null);
      setNote("");
      toast("通報しました。運営が確認します。");
    },
    onError: toastError,
  });
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="通報する"
      description="通報したことは相手に伝わりません。"
      footer={
        <Button
          disabled={!reason}
          busy={send.isPending}
          onClick={() => reason && send.mutate(reason)}
        >
          通報する
        </Button>
      }
    >
      <fieldset className="space-y-1">
        <legend className="sr-only">理由</legend>
        {REPORT_REASONS.map(({ key, label, hint }) => (
          <label
            key={key}
            className={cn(
              "flex cursor-pointer gap-3 rounded-control px-3 py-2.5 hover:bg-line",
              reason === key && "bg-line",
            )}
          >
            <input
              type="radio"
              name="reason"
              checked={reason === key}
              onChange={() => setReason(key)}
              className="mt-1.5 size-4 accent-ink"
            />
            <span>
              <span className="block font-bold text-15">{label}</span>
              <span className="block text-13 text-ink-2">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="mt-4">
        <TextArea
          label="補足"
          optional
          count={500}
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
        />
      </div>
    </Dialog>
  );
}
