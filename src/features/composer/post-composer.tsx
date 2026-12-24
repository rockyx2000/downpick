"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CreatePostInput } from "@/domain/schemas";
import type { BandWithGenres, GigRef, PostView } from "@/domain/types";
import { api } from "@/lib/api";
import { postKeys } from "@/lib/post-cache";
import { Button } from "@/ui/button";
import { TextArea, TextField } from "@/ui/field";
import { SwitchRow } from "@/ui/switch";
import { toast, toastError } from "@/ui/toast";
import { BandPicker } from "../bands/band-picker";
import { GenreField } from "../genres/genre-field";
import { GigPicker } from "../gigs/gig-picker";
import { stop } from "../riffs/engine";
import { RiffCard } from "../riffs/riff-card";
import { MediaPicker } from "./media-picker";
import { type RiffForm, RiffInput, toBpm } from "./riff-input";
import { sendFile, useUploads } from "./upload";

const MAX_MEDIA = 10;
const MAX_CAPTION = 2200;

type Details = {
  genre: string | null;
  caption: string;
  trackTitle: string;
  trackArtist: string;
  bands: BandWithGenres[];
  gig: GigRef | null;
  commentsOff: boolean;
};

export type ComposerStart = {
  /** この上に重ねる */
  base: PostView | null;
  gig: { ref: GigRef; bands: BandWithGenres[] } | null;
  genre: string | null;
  favorites: string[];
};

/** 写真・動画の投稿と、リフの投稿。どちらもジャンルがないと出せない。(ADR 0002) */
export function PostComposer({
  kind,
  start,
  onDone,
}: {
  kind: "media" | "riff";
  start: ComposerStart;
  onDone: () => void;
}) {
  const { base, gig, favorites } = start;
  const router = useRouter();
  const client = useQueryClient();
  const uploads = useUploads(MAX_MEDIA);
  const [tried, setTried] = useState(false);
  const [riff, setRiff] = useState<RiffForm>({
    draft: null,
    part: "guitar",
    bpm: String(base?.riff?.layers.find((l) => l.bpm)?.bpm ?? ""),
    tuning: base?.riff?.layers.find((l) => l.tuning)?.tuning ?? "",
    nudgeMs: 0,
  });
  const [details, setDetails] = useState<Details>({
    genre: start.genre ?? base?.genre ?? null,
    caption: "",
    trackTitle: "",
    trackArtist: "",
    bands: gig && gig.bands.length <= 3 ? gig.bands : [],
    gig: gig?.ref ?? null,
    commentsOff: false,
  });
  const edit = (change: Partial<Details>) =>
    setDetails((now) => ({ ...now, ...change }));

  const missing =
    kind === "riff"
      ? riff.draft
        ? null
        : "リフを録音するか、音声ファイルを選んでください。"
      : uploads.items.length === 0
        ? "写真か動画を選んでください。"
        : uploads.failed
          ? "送れていないものがあります。送り直すか、外してください。"
          : uploads.busy
            ? "送り終わるまで少し待ってください。"
            : null;
  const noGenre = details.genre === null ? "ジャンルを選んでください。" : null;

  const post = useMutation({
    mutationFn: async (genre: string) => {
      const { bands, gig: chosen, ...text } = details;
      const input: CreatePostInput = {
        ...text,
        genre,
        media: [],
        riff: null,
        bandIds: bands.map((b) => b.id),
        gigId: chosen?.id ?? null,
      };
      if (kind === "riff" && riff.draft) {
        const { draft } = riff;
        const audio = await sendFile(draft.file, draft.name, {
          durationMs: draft.durationMs,
          peaks: draft.peaks,
        });
        const under = base?.riff?.layers.at(-1)?.startMs ?? 0;
        input.riff = {
          mediaId: audio.id,
          part: riff.part,
          bpm: toBpm(riff.bpm),
          tuning: (riff.tuning || null) as NonNullable<
            CreatePostInput["riff"]
          >["tuning"],
          parentId: base?.id ?? null,
          // 画面では曲の頭からのずれ、保存するのはすぐ下の層からのずれ
          offsetMs: Math.round(riff.nudgeMs - under),
        };
      } else {
        input.media = uploads.items.flatMap((item) =>
          item.media ? [{ id: item.media.id, alt: item.alt }] : [],
        );
      }
      return (await api.posts.$post({ json: input })).json();
    },
    onSuccess: (created) => {
      stop();
      void client.invalidateQueries({ queryKey: postKeys.all });
      if (base) {
        void client.invalidateQueries({ queryKey: postKeys.one(base.id) });
      }
      toast(base ? "重ねて投稿しました。" : "投稿しました。");
      router.push(`/p/${created.id}`);
      onDone();
    },
    onError: toastError,
  });

  const submit = () => {
    setTried(true);
    if (missing) return toast(missing);
    if (!details.genre) return toast("ジャンルを選んでください。");
    post.mutate(details.genre);
  };

  return (
    <div className="grid gap-x-10 gap-y-8 px-4 sm:px-0 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div>
        {kind === "media" ? (
          <MediaPicker uploads={uploads} max={MAX_MEDIA} />
        ) : (
          <div className="space-y-6">
            {base?.riff && (
              <section>
                <h2 className="mb-2 font-bold text-17">
                  {base.author.name}のリフに重ねる
                </h2>
                <RiffCard riffId={base.id} riff={base.riff} mixer still />
              </section>
            )}
            <RiffInput
              base={base}
              form={riff}
              onChange={(change) => setRiff((now) => ({ ...now, ...change }))}
            />
          </div>
        )}
      </div>
      <div className="space-y-5">
        <GenreField
          value={details.genre}
          onChange={(genre) => edit({ genre })}
          favorites={favorites}
          error={tried ? noGenre : null}
        />
        <TextArea
          label="本文"
          optional
          count={MAX_CAPTION}
          hint="#タグ と @ユーザー名 が使えます"
          value={details.caption}
          onChange={(event) => edit({ caption: event.currentTarget.value })}
        />
        <BandPicker
          label="バンド"
          optional
          max={8}
          value={details.bands}
          onChange={(bands) => edit({ bands })}
        />
        <GigPicker
          value={details.gig}
          onChange={(next) => edit({ gig: next })}
        />
        {kind === "media" && (
          <div className="grid grid-cols-2 gap-3">
            <TextField
              label="聴いている曲"
              optional
              maxLength={100}
              value={details.trackTitle}
              onChange={(event) =>
                edit({ trackTitle: event.currentTarget.value })
              }
            />
            <TextField
              label="アーティスト"
              optional
              maxLength={100}
              value={details.trackArtist}
              onChange={(event) =>
                edit({ trackArtist: event.currentTarget.value })
              }
            />
          </div>
        )}
        <SwitchRow
          label="コメントを受け付けない"
          checked={details.commentsOff}
          onChange={(commentsOff) => edit({ commentsOff })}
        />
        <Button
          size="lg"
          className="w-full"
          busy={post.isPending}
          disabled={details.caption.length > MAX_CAPTION}
          onClick={submit}
        >
          {base ? "重ねて投稿する" : "投稿する"}
        </Button>
        {tried && missing && (
          <p role="alert" className="-mt-3 text-13 text-danger">
            {missing}
          </p>
        )}
      </div>
    </div>
  );
}
