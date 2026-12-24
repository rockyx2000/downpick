"use client";

import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  LoaderCircle,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { Reorder } from "motion/react";
import { type DragEvent, type ReactNode, useRef, useState } from "react";
import { mediaUrl, thumbUrl } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "@/ui/button";
import { TextField } from "@/ui/field";
import { toast } from "@/ui/toast";
import type { Upload, Uploads } from "./upload";

const ACCEPT = "image/*,video/*,.heic,.heif";

const complain = (
  { extra, unknown }: ReturnType<Uploads["add"]>,
  max: number,
) => {
  if (unknown > 0) toast("写真と動画だけを選べます。");
  else if (extra > 0) toast(`1つの投稿に入れられるのは${max}点までです。`);
};

/** 選ぶ、落とす、貼りつける、のどれでも受け取る枠。 */
export function DropZone({
  uploads,
  max,
  children,
  className,
}: {
  uploads: Uploads;
  max: number;
  children: (choose: () => void) => ReactNode;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (files: Iterable<File>) => complain(uploads.add(files), max);
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    take(event.dataTransfer.files);
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 落とす操作は近道。同じことが中のボタンでできる
    <div
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      onPaste={(event) => {
        if (event.clipboardData.files.length > 0) {
          event.preventDefault();
          take(event.clipboardData.files);
        }
      }}
      className={cn(
        "rounded-media",
        over && "outline-2 outline-focus outline-dashed outline-offset-4",
        className,
      )}
    >
      {children(() => input.current?.click())}
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple={max > 1}
        aria-label="写真や動画を選ぶ"
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          take([...(event.currentTarget.files ?? [])]);
          event.currentTarget.value = "";
        }}
      />
    </div>
  );
}

/** 送信中は手もとの絵、送り終えたらサーバーが作り直した絵を見せる。 */
export function UploadFace({
  item,
  full = false,
  className,
}: {
  item: Upload;
  full?: boolean;
  className?: string;
}) {
  const { media, kind, preview } = item;
  const cls = cn("size-full", className);
  if (kind === "video") {
    return (
      <video
        src={media ? mediaUrl(media.id) : preview}
        className={cls}
        muted
        loop
        playsInline
        autoPlay={full}
        preload="metadata"
      />
    );
  }
  return (
    // biome-ignore lint/performance/noImgElement: 手もとのファイルをそのまま見せる
    <img
      src={media ? (full ? mediaUrl : thumbUrl)(media.id) : preview}
      alt=""
      draggable={false}
      className={cls}
    />
  );
}

export function UploadState({ item }: { item: Upload }) {
  if (item.media) return null;
  return (
    <span className="absolute inset-0 grid place-items-center bg-black/45 text-white">
      {item.error ? (
        <TriangleAlert size={22} aria-label="送れませんでした" />
      ) : (
        <LoaderCircle size={22} className="animate-spin" aria-label="送信中" />
      )}
    </span>
  );
}

export function MediaPicker({
  uploads,
  max,
}: {
  uploads: Uploads;
  max: number;
}) {
  const { items } = uploads;
  const [picked, setPicked] = useState<string | null>(null);
  const current = items.find((item) => item.key === picked) ?? items[0];
  const at = current ? items.indexOf(current) : -1;
  const move = (step: number) => {
    const keys = items.map((item) => item.key);
    const [key] = keys.splice(at, 1);
    keys.splice(at + step, 0, key);
    uploads.reorder(keys);
  };

  if (!current) {
    return (
      <DropZone uploads={uploads} max={max}>
        {(choose) => (
          <button
            type="button"
            onClick={choose}
            className="flex aspect-4/5 max-h-[34rem] w-full flex-col items-center justify-center gap-3 rounded-media border border-line-strong border-dashed text-center transition-colors hover:border-ink hover:bg-surface max-sm:aspect-square"
          >
            <ImagePlus size={36} strokeWidth={1.5} aria-hidden="true" />
            <span className="font-bold text-17">写真や動画を選ぶ</span>
            <span className="max-w-72 text-balance text-13 text-ink-2">
              {`${max}点まで。ここに落としても、貼りつけても入ります。`}
              <br />
              位置情報は消してから保存します。
            </span>
          </button>
        )}
      </DropZone>
    );
  }

  return (
    <DropZone uploads={uploads} max={max}>
      {(choose) => (
        <>
          <div className="relative grid aspect-4/5 max-h-[34rem] w-full place-items-center overflow-hidden rounded-media bg-black max-sm:aspect-square">
            <UploadFace item={current} full className="object-contain" />
            <UploadState item={current} />
          </div>
          {current.error && (
            <div className="mt-3 flex items-center gap-3">
              <p role="alert" className="flex-1 text-13 text-danger">
                {current.error}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => uploads.retry(current)}
              >
                <RefreshCw size={15} aria-hidden="true" />
                送り直す
              </Button>
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <Reorder.Group
              as="ul"
              values={items.map((item) => item.key)}
              onReorder={uploads.reorder}
              className="flex flex-wrap gap-2"
            >
              {items.map((item, i) => (
                <Reorder.Item
                  key={item.key}
                  value={item.key}
                  className="relative cursor-grab touch-none active:cursor-grabbing"
                >
                  <button
                    type="button"
                    aria-label={`${i + 1}点目を選ぶ`}
                    aria-pressed={item === current}
                    onClick={() => setPicked(item.key)}
                    className={cn(
                      "relative block size-16 overflow-hidden rounded-chip",
                      item === current
                        ? "outline-2 outline-ink outline-offset-2"
                        : "opacity-75 hover:opacity-100",
                    )}
                  >
                    <UploadFace item={item} className="object-cover" />
                    <UploadState item={item} />
                  </button>
                </Reorder.Item>
              ))}
            </Reorder.Group>
            {items.length < max && (
              <button
                type="button"
                onClick={choose}
                aria-label="写真や動画を足す"
                className="grid size-16 shrink-0 place-items-center rounded-chip border border-line-strong border-dashed hover:border-ink"
              >
                <ImagePlus size={20} />
              </button>
            )}
          </div>
          <div className="mt-4 flex items-end gap-1">
            <div className="min-w-0 flex-1">
              <TextField
                key={current.key}
                label={`${at + 1}点目の説明`}
                optional
                hint="画像が見えない人に読み上げられます。検索にも使います。"
                maxLength={300}
                value={current.alt}
                onChange={(event) =>
                  uploads.setAlt(current.key, event.currentTarget.value)
                }
              />
            </div>
            <div className="mb-[1.6rem] flex">
              <IconButton
                icon={ArrowLeft}
                label="前へ動かす"
                size={18}
                disabled={at === 0}
                onClick={() => move(-1)}
              />
              <IconButton
                icon={ArrowRight}
                label="後ろへ動かす"
                size={18}
                disabled={at === items.length - 1}
                onClick={() => move(1)}
              />
              <IconButton
                icon={Trash2}
                label="外す"
                size={18}
                onClick={() => uploads.remove(current.key)}
              />
            </div>
          </div>
        </>
      )}
    </DropZone>
  );
}
