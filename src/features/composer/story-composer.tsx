"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/ui/button";
import { TextField } from "@/ui/field";
import { GenreName } from "@/ui/genre-name";
import { toast, toastError } from "@/ui/toast";
import { GenreField } from "../genres/genre-field";
import { storiesKey } from "../stories/tray";
import { DropZone, UploadFace, UploadState } from "./media-picker";
import { useUploads } from "./upload";

/** 24時間で消えるストーリー。1枚だけ、ジャンルつきで。 */
export function StoryComposer({
  genre: initialGenre,
  favorites,
  onDone,
}: {
  genre: string | null;
  favorites: string[];
  onDone: () => void;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const uploads = useUploads(1);
  const [genre, setGenre] = useState(initialGenre);
  const [caption, setCaption] = useState("");
  const [tried, setTried] = useState(false);
  const item = uploads.items[0];

  const post = useMutation({
    mutationFn: async (json: { mediaId: string; genre: string }) =>
      api.stories.$post({ json: { ...json, caption } }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: storiesKey });
      toast("ストーリーに出しました。24時間で消えます。");
      router.push("/");
      onDone();
    },
    onError: toastError,
  });

  const submit = () => {
    setTried(true);
    if (!item) return toast("写真か動画を1つ選んでください。");
    if (item.error) return toast(item.error);
    if (!item.media) return toast("送り終わるまで少し待ってください。");
    if (!genre) return toast("ジャンルを選んでください。");
    post.mutate({ mediaId: item.media.id, genre });
  };

  return (
    <div className="grid gap-x-10 gap-y-8 px-4 sm:px-0 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <DropZone
        uploads={uploads}
        max={1}
        className="mx-auto w-full max-w-[20rem]"
      >
        {(choose) =>
          item ? (
            <div className="relative aspect-9/16 overflow-hidden rounded-media bg-black">
              <UploadFace item={item} full className="object-contain" />
              <UploadState item={item} />
              <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent p-4 pt-16 text-white">
                {genre && <GenreName slug={genre} className="block text-28" />}
                {caption && <p className="mt-2 text-15">{caption}</p>}
              </div>
              <Button
                size="sm"
                className="absolute top-3 right-3"
                onClick={() => uploads.remove(item.key)}
              >
                選び直す
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={choose}
              className="flex aspect-9/16 w-full flex-col items-center justify-center gap-3 rounded-media border border-line-strong border-dashed text-center hover:border-ink hover:bg-surface"
            >
              <ImagePlus size={36} strokeWidth={1.5} aria-hidden="true" />
              <span className="font-bold text-17">写真か動画を1つ選ぶ</span>
              <span className="max-w-56 text-13 text-ink-2">
                縦長がきれいに収まります。24時間で消えます。
              </span>
            </button>
          )
        }
      </DropZone>
      <div className="space-y-5">
        <GenreField
          value={genre}
          onChange={setGenre}
          favorites={favorites}
          error={tried && !genre ? "ジャンルを選んでください。" : null}
        />
        <TextField
          label="ひとこと"
          optional
          count={150}
          maxLength={150}
          value={caption}
          onChange={(event) => setCaption(event.currentTarget.value)}
        />
        <Button
          size="lg"
          className="w-full"
          busy={post.isPending}
          onClick={submit}
        >
          ストーリーに出す
        </Button>
      </div>
    </div>
  );
}
