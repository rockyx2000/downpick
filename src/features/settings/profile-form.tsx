"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { ProfileView } from "@/domain/types";
import { api } from "@/lib/api";
import { Avatar } from "@/ui/avatar";
import { Button } from "@/ui/button";
import { TextArea, TextField } from "@/ui/field";
import { SwitchRow } from "@/ui/switch";
import { toast, toastError } from "@/ui/toast";
import { sendFile } from "../composer/upload";

export function ProfileForm({ profile }: { profile: ProfileView }) {
  const router = useRouter();
  const client = useQueryClient();
  const picker = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    name: profile.name,
    bio: profile.bio,
    location: profile.location,
    isPrivate: profile.isPrivate,
    imageId: profile.image,
  });
  const edit = (change: Partial<typeof form>) =>
    setForm((now) => ({ ...now, ...change }));
  const upload = useMutation({
    mutationFn: async (file: File) => sendFile(file, file.name),
    onSuccess: (media) => {
      if (media.kind === "image") edit({ imageId: media.id });
      else toast("写真を選んでください。");
    },
    onError: toastError,
  });
  const save = useMutation({
    mutationFn: async () => api.me.$patch({ json: form }),
    onSuccess: () => {
      toast("プロフィールを保存しました。");
      // 名前やアイコンはどの画面にも出るので、手もとの控えをすべて読み直す
      void client.invalidateQueries();
      router.refresh();
    },
    onError: toastError,
  });

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="flex items-center gap-5">
        <Avatar user={{ name: form.name, image: form.imageId }} size={80} />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            busy={upload.isPending}
            onClick={() => picker.current?.click()}
          >
            アイコンを変える
          </Button>
          {form.imageId && (
            <Button
              variant="quiet"
              size="sm"
              onClick={() => edit({ imageId: null })}
            >
              外す
            </Button>
          )}
        </div>
        <input
          ref={picker}
          type="file"
          accept="image/*,.heic,.heif"
          aria-label="アイコンの写真を選ぶ"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) upload.mutate(file);
          }}
        />
      </div>
      <TextField
        label="名前"
        required
        maxLength={40}
        value={form.name}
        onChange={(event) => edit({ name: event.currentTarget.value })}
      />
      <TextArea
        label="自己紹介"
        optional
        count={300}
        value={form.bio}
        onChange={(event) => edit({ bio: event.currentTarget.value })}
      />
      <TextField
        label="地域"
        optional
        maxLength={40}
        value={form.location}
        onChange={(event) => edit({ location: event.currentTarget.value })}
      />
      <SwitchRow
        label="鍵アカウントにする"
        hint={
          form.isPrivate
            ? "承認した人だけが、投稿とストーリーを見られます"
            : profile.isPrivate
              ? "保存すると、届いているフォロー申請はすべて承認されます"
              : "だれでも投稿とストーリーを見られます"
        }
        checked={form.isPrivate}
        onChange={(isPrivate) => edit({ isPrivate })}
      />
      <Button
        type="submit"
        busy={save.isPending}
        disabled={form.name.trim() === "" || form.bio.length > 300}
      >
        プロフィールを保存
      </Button>
    </form>
  );
}
