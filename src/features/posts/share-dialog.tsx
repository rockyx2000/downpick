"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Link as LinkIcon } from "lucide-react";
import { useState } from "react";
import type { ConversationView } from "@/domain/types";
import { api } from "@/lib/api";
import { Avatar, AvatarStack } from "@/ui/avatar";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { toast, toastError } from "@/ui/toast";

export const conversationName = (room: ConversationView): string =>
  room.title ??
  (room.others.map((u) => u.name).join("、") || "退出した相手との会話");

export function ShareDialog({
  open,
  onOpenChange,
  postId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  postId: string;
}) {
  const client = useQueryClient();
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set());
  const { data: rooms } = useQuery({
    queryKey: ["conversations"],
    queryFn: async () => (await api.conversations.$get()).json(),
    enabled: open,
  });
  const send = useMutation({
    mutationFn: async (id: string) => {
      await api.conversations[":id"].messages.$post({
        param: { id },
        json: { body: "", mediaId: null, postId },
      });
      return id;
    },
    onSuccess: (id) => {
      setSent((done) => new Set(done).add(id));
      void client.invalidateQueries({ queryKey: ["conversations"] });
      void client.invalidateQueries({ queryKey: ["messages", id] });
    },
    onError: toastError,
  });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/p/${postId}`);
      toast("リンクをコピーしました。");
      onOpenChange(false);
    } catch {
      toast("コピーできませんでした。アドレスバーからコピーしてください。");
    }
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setSent(new Set());
        onOpenChange(next);
      }}
      title="共有する"
    >
      <Button variant="outline" className="w-full" onClick={copy}>
        <LinkIcon size={18} aria-hidden="true" />
        リンクをコピー
      </Button>
      <h3 className="mt-5 mb-2 font-bold text-13">メッセージで送る</h3>
      <ul className="space-y-1">
        {rooms?.map((room) => (
          <li key={room.id} className="flex items-center gap-3 py-1.5">
            {room.isGroup ? (
              <AvatarStack users={room.others.slice(0, 2)} size={28} />
            ) : (
              room.others[0] && <Avatar user={room.others[0]} size={36} />
            )}
            <span className="min-w-0 flex-1 truncate">
              {conversationName(room)}
            </span>
            {sent.has(room.id) ? (
              <span className="flex items-center gap-1 text-13 text-ink-2">
                <Check size={16} aria-hidden="true" />
                送りました
              </span>
            ) : (
              <Button
                size="sm"
                variant="outline"
                busy={send.isPending && send.variables === room.id}
                onClick={() => send.mutate(room.id)}
              >
                送る
              </Button>
            )}
          </li>
        ))}
        {rooms?.length === 0 && (
          <li className="text-13 text-ink-2">
            まだ会話がありません。相手のプロフィールからメッセージを始められます。
          </li>
        )}
      </ul>
    </Dialog>
  );
}
