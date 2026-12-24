"use client";

import { useState } from "react";
import type { MediaView } from "@/domain/types";
import { checkedFetch } from "@/lib/api";
import { newId } from "@/lib/id";

type AvMeta = {
  durationMs: number;
  width?: number;
  height?: number;
  peaks?: number[];
};

export async function sendFile(
  file: Blob,
  name: string,
  meta?: AvMeta,
): Promise<MediaView> {
  const body = new FormData();
  body.set("file", file, name);
  if (meta) body.set("meta", JSON.stringify(meta));
  const response = await checkedFetch("/api/uploads", { method: "POST", body });
  return response.json();
}

/** 長さと大きさは、ブラウザに読ませて調べる。サーバーに ffmpeg を置かずに済む。(ADR 0016) */
function readVideo(file: File): Promise<AvMeta> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const finish = () => {
      URL.revokeObjectURL(url);
      resolve({
        durationMs: video.duration * 1000,
        width: video.videoWidth || undefined,
        height: video.videoHeight || undefined,
      });
    };
    video.preload = "metadata";
    video.muted = true;
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(
        new Error(
          "このブラウザでは読めない動画です。MP4(H.264)で書き出してみてください。",
        ),
      );
    };
    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration)) return finish();
      // 長さが書かれていない WebM は、終わりまで飛ばすと長さがわかる
      video.ontimeupdate = finish;
      video.currentTime = 1e7;
    };
    video.src = url;
  });
}

const PARALLEL = 3;
let running = 0;
const waiting: (() => void)[] = [];

/** 一度に何枚選ばれても、送るのは3つずつ。 */
async function inTurn<T>(job: () => Promise<T>): Promise<T> {
  if (running >= PARALLEL) await new Promise<void>((go) => waiting.push(go));
  running++;
  try {
    return await job();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

export type Upload = {
  key: string;
  file: File;
  kind: "image" | "video";
  /** 送り終わるまでの仮の絵 */
  preview: string;
  media: MediaView | null;
  error: string | null;
  alt: string;
};

const HEIC = /\.hei[cf]$/i;
const kindOf = (file: File): Upload["kind"] | null =>
  file.type.startsWith("image/") || HEIC.test(file.name)
    ? "image"
    : file.type.startsWith("video/")
      ? "video"
      : null;

export function useUploads(limit: number) {
  const [items, setItems] = useState<Upload[]>([]);

  const patch = (key: string, change: Partial<Upload>) =>
    setItems((all) =>
      all.map((item) => (item.key === key ? { ...item, ...change } : item)),
    );

  const send = async ({ key, file, kind, preview }: Upload) => {
    patch(key, { error: null });
    try {
      const media = await inTurn(async () =>
        sendFile(
          file,
          file.name,
          kind === "video" ? await readVideo(file) : undefined,
        ),
      );
      patch(key, { media });
      URL.revokeObjectURL(preview);
    } catch (error) {
      patch(key, {
        error: error instanceof Error ? error.message : "送れませんでした。",
      });
    }
  };

  /** 選んだそばから送り始める。入りきらなかった数を返す。 */
  const add = (files: Iterable<File>): { extra: number; unknown: number } => {
    const known = [...files].flatMap((file) => {
      const kind = kindOf(file);
      return kind ? [{ file, kind }] : [];
    });
    const room = Math.max(0, limit - items.length);
    const next = known.slice(0, room).map(
      ({ file, kind }): Upload => ({
        key: newId(),
        file,
        kind,
        preview: URL.createObjectURL(file),
        media: null,
        error: null,
        alt: "",
      }),
    );
    setItems((all) => [...all, ...next]);
    for (const item of next) void send(item);
    return {
      extra: known.length - next.length,
      unknown: [...files].length - known.length,
    };
  };

  return {
    items,
    add,
    retry: (item: Upload) => void send(item),
    remove: (key: string) =>
      setItems((all) => all.filter((item) => item.key !== key)),
    setAlt: (key: string, alt: string) => patch(key, { alt }),
    reorder: (keys: readonly string[]) =>
      setItems((all) =>
        keys.flatMap((key) => all.find((item) => item.key === key) ?? []),
      ),
    busy: items.some((item) => !item.media && !item.error),
    failed: items.some((item) => item.error !== null),
  };
}

export type Uploads = ReturnType<typeof useUploads>;
