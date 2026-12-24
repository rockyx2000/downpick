"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { PostView } from "@/domain/types";
import { api } from "@/lib/api";
import { patchPost } from "@/lib/post-cache";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { TextArea } from "@/ui/field";
import { SwitchRow } from "@/ui/switch";
import { toast, toastError } from "@/ui/toast";
import { GenreField } from "../genres/genre-field";

export function EditDialog({
  post,
  open,
  onOpenChange,
}: {
  post: PostView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const client = useQueryClient();
  const [genre, setGenre] = useState(post.genre);
  const [caption, setCaption] = useState(post.caption);
  const [commentsOff, setCommentsOff] = useState(post.commentsOff);
  const save = useMutation({
    mutationFn: async () =>
      (
        await api.posts[":id"].$patch({
          param: { id: post.id },
          json: { genre, caption, commentsOff },
        })
      ).json(),
    onSuccess: (next) => {
      patchPost(client, post.id, (p) => ({ ...next, reason: p.reason }));
      onOpenChange(false);
      toast("変更を保存しました。");
    },
    onError: toastError,
  });
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="投稿を編集する"
      footer={
        <Button
          busy={save.isPending}
          disabled={caption.length > 2200}
          onClick={() => save.mutate()}
        >
          変更を保存
        </Button>
      }
    >
      <div className="space-y-5">
        <GenreField value={genre} onChange={setGenre} favorites={[]} />
        <TextArea
          label="本文"
          optional
          count={2200}
          value={caption}
          onChange={(event) => setCaption(event.currentTarget.value)}
        />
        <SwitchRow
          label="コメントを受け付けない"
          checked={commentsOff}
          onChange={setCommentsOff}
        />
      </div>
    </Dialog>
  );
}
