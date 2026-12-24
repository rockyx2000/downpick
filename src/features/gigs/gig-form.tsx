"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BandWithGenres } from "@/domain/types";
import { api } from "@/lib/api";
import { fromTokyoInput } from "@/lib/time";
import { Button } from "@/ui/button";
import { TextArea, TextField } from "@/ui/field";
import { toast, toastError } from "@/ui/toast";
import { BandPicker } from "../bands/band-picker";
import { DropZone, UploadFace, UploadState } from "../composer/media-picker";
import { useUploads } from "../composer/upload";

const EMPTY = {
  title: "",
  venue: "",
  area: "",
  date: "",
  doors: "",
  starts: "",
  price: "",
  about: "",
  bands: [] as BandWithGenres[],
};

/** ライブの登録。時刻はすべて日本時間として扱う。 */
export function GigForm() {
  const router = useRouter();
  const client = useQueryClient();
  const poster = useUploads(1);
  const [form, setForm] = useState(EMPTY);
  const edit = (change: Partial<typeof EMPTY>) =>
    setForm((now) => ({ ...now, ...change }));
  const file = poster.items[0];

  const at = (time: string) =>
    fromTokyoInput(`${form.date}T${time}`).toISOString();
  const create = useMutation({
    mutationFn: async () =>
      (
        await api.gigs.$post({
          json: {
            title: form.title,
            venue: form.venue,
            area: form.area,
            price: form.price,
            about: form.about,
            doorsAt: form.doors ? at(form.doors) : null,
            startsAt: at(form.starts),
            posterId: file?.media?.id ?? null,
            bandIds: form.bands.map((b) => b.id),
          },
        })
      ).json(),
    onSuccess: (gig) => {
      void client.invalidateQueries({ queryKey: ["gigs"] });
      toast("ライブを登録しました。");
      router.push(`/gigs/${gig.id}`);
      setForm(EMPTY);
      if (file) poster.remove(file.key);
    },
    onError: toastError,
  });

  return (
    <form
      className="grid gap-x-10 gap-y-8 px-4 sm:px-0 lg:grid-cols-[18rem_minmax(0,1fr)]"
      onSubmit={(event) => {
        event.preventDefault();
        if (form.bands.length === 0) {
          toast("出演バンドを1組以上入れてください。");
        } else if (file && !file.media) {
          toast(file.error ?? "フライヤーを送り終わるまで少し待ってください。");
        } else {
          create.mutate();
        }
      }}
    >
      <DropZone uploads={poster} max={1} className="mx-auto w-full max-w-72">
        {(choose) =>
          file ? (
            <div className="relative aspect-[1080/1528] overflow-hidden rounded-media bg-black">
              <UploadFace item={file} full className="object-contain" />
              <UploadState item={file} />
              <Button
                size="sm"
                className="absolute top-3 right-3"
                onClick={() => poster.remove(file.key)}
              >
                選び直す
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={choose}
              className="flex aspect-[1080/1528] w-full flex-col items-center justify-center gap-3 rounded-media border border-line-strong border-dashed px-6 text-center hover:border-ink hover:bg-surface"
            >
              <ImagePlus size={32} strokeWidth={1.5} aria-hidden="true" />
              <span className="font-bold">フライヤーを選ぶ</span>
              <span className="text-13 text-ink-2">
                なければ、出演バンドの名前で1枚組みます。
              </span>
            </button>
          )
        }
      </DropZone>
      <div className="space-y-5">
        <TextField
          label="タイトル"
          required
          maxLength={80}
          value={form.title}
          onChange={(event) => edit({ title: event.currentTarget.value })}
        />
        <BandPicker
          label="出演バンド"
          hint="出演順の逆に、トリから入れてください。先に入れたものほど大きく出ます。"
          max={30}
          value={form.bands}
          onChange={(bands) => edit({ bands })}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            label="日付"
            type="date"
            required
            value={form.date}
            onChange={(event) => edit({ date: event.currentTarget.value })}
          />
          <TextField
            label="開場"
            type="time"
            optional
            value={form.doors}
            onChange={(event) => edit({ doors: event.currentTarget.value })}
          />
          <TextField
            label="開演"
            type="time"
            required
            value={form.starts}
            onChange={(event) => edit({ starts: event.currentTarget.value })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <TextField
            label="会場"
            required
            maxLength={60}
            value={form.venue}
            onChange={(event) => edit({ venue: event.currentTarget.value })}
          />
          <TextField
            label="地域"
            required
            maxLength={20}
            placeholder="東京"
            value={form.area}
            onChange={(event) => edit({ area: event.currentTarget.value })}
          />
        </div>
        <TextField
          label="料金"
          optional
          maxLength={60}
          placeholder="前売 3,500円、当日 4,000円"
          value={form.price}
          onChange={(event) => edit({ price: event.currentTarget.value })}
        />
        <TextArea
          label="説明"
          optional
          count={1000}
          value={form.about}
          onChange={(event) => edit({ about: event.currentTarget.value })}
        />
        <Button type="submit" size="lg" busy={create.isPending}>
          ライブを登録する
        </Button>
      </div>
    </form>
  );
}
