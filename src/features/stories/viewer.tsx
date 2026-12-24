"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pause, Play, Trash2, Volume2, VolumeX, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { HORN_WORDS } from "@/domain/horns";
import type { StoryReel, StoryView } from "@/domain/types";
import { api, mediaUrl } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useOnHide } from "@/lib/use-event";
import { Avatar } from "@/ui/avatar";
import { ConfirmDialog, Dialog, useOpen } from "@/ui/dialog";
import { GenreName } from "@/ui/genre-name";
import { heat } from "@/ui/heat";
import { HornsIcon } from "@/ui/icons";
import { TimeAgo } from "@/ui/time-ago";
import { toast, toastError } from "@/ui/toast";
import { HornMeter } from "../horns/meter";
import { UserRow } from "../people/person-row";
import { storiesKey } from "./tray";

const PHOTO_MS = 6000;

/**
 * ストーリーを1枚ずつ見せる画面。
 * 右を押すと次、左で前。押している間は止まる。キーボードは左右の矢印とスペース。
 */
export function StoryViewer({
  reel,
  isMine,
  next,
  previous,
}: {
  reel: StoryReel;
  isMine: boolean;
  /** 次に見る人のユーザー名 */
  next: string | null;
  previous: string | null;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const { stories, author } = reel;
  const firstUnseen = stories.findIndex((s) => !s.seen);
  const [at, setAt] = useState(Math.max(0, firstUnseen));
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [sound, setSound] = useState(false);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [listing, setListing] = useOpen();
  const [removing, setRemoving] = useOpen();
  const bar = useRef<HTMLSpanElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  /** 進みぐあい(0〜1)と、それがどの1枚のものか */
  const progress = useRef({ id: "", value: 0 });
  const pressedAt = useRef(0);
  const story = stories[at];
  const level = levels[story.id] ?? story.level;
  const still = paused || holding || listing || removing;

  const close = () => {
    void client.invalidateQueries({ queryKey: storiesKey });
    router.push("/");
  };
  const go = (step: 1 | -1) => {
    const to = at + step;
    if (to >= 0 && to < stories.length) setAt(to);
    else if (step === 1 && next) router.replace(`/stories/${next}`);
    else if (step === 1) close();
    else if (previous) router.replace(`/stories/${previous}`);
  };

  useEffect(() => {
    if (isMine || story.seen) return;
    api.stories[":id"].view
      .$put({ param: { id: story.id }, json: { level: null } })
      .catch(() => {});
  }, [isMine, story.id, story.seen]);

  const advance = useRef(go);
  useEffect(() => {
    advance.current = go;
  });
  useEffect(() => {
    const player = video.current;
    if (player) {
      if (still) player.pause();
      else player.play().catch(() => {});
    }
    if (still) return;
    if (progress.current.id !== story.id) {
      progress.current = { id: story.id, value: 0 };
    }
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const state = progress.current;
      if (player?.duration) {
        state.value = player.currentTime / player.duration;
      } else if (!player) {
        state.value = Math.min(1, state.value + (now - last) / PHOTO_MS);
      }
      last = now;
      bar.current?.style.setProperty("scale", `${state.value} 1`);
      if (!player && state.value >= 1) advance.current(1);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [still, story.id]);
  useOnHide(() => video.current?.pause());

  const react = useMutation({
    mutationFn: async ({ id, value }: { id: string; value: number }) =>
      api.stories[":id"].view.$put({
        param: { id },
        json: { level: value },
      }),
    onError: toastError,
  });
  const remove = useMutation({
    mutationFn: async () =>
      api.stories[":id"].$delete({ param: { id: story.id } }),
    onSuccess: () => {
      toast("ストーリーを削除しました。");
      close();
    },
    onError: toastError,
  });

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (listing || removing) return;
    const onSlider = (event.target as Element).closest('[role="slider"]');
    if (event.key === "Escape") close();
    else if (onSlider) return;
    // ボタンに焦点があるときのスペースは、そのボタンを押す操作
    else if (event.key === " " && event.target === event.currentTarget) {
      setPaused((now) => !now);
    } else if (event.key === "ArrowRight") go(1);
    else if (event.key === "ArrowLeft") go(-1);
    else return;
    event.preventDefault();
  };
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => stage.current?.focus(), []);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 矢印キーの近道。同じことが中のボタンでできる
    <div
      ref={stage}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="on-black grid min-h-dvh place-items-center bg-black text-white outline-none"
    >
      <article
        aria-label={`${author.name}のストーリー ${at + 1}/${stories.length}`}
        className="relative h-dvh w-full max-w-[calc(100dvh*9/16)] overflow-hidden sm:my-4 sm:h-[calc(100dvh-2rem)] sm:rounded-media"
      >
        <Face
          story={story}
          videoRef={video}
          muted={!sound}
          onEnd={() => go(1)}
        />
        <div className="absolute inset-x-0 top-0 bg-linear-to-b from-black/70 to-transparent px-3 pt-3 pb-14">
          <div className="flex gap-1" aria-hidden="true">
            {stories.map((s, i) => (
              <span
                key={s.id}
                className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35"
              >
                <span
                  ref={i === at ? bar : undefined}
                  className="block h-full origin-left bg-white"
                  style={{ scale: i < at ? "1 1" : "0 1" }}
                />
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-1">
            <Link
              href={`/u/${author.username}`}
              className="relative z-20 mr-auto flex min-w-0 items-center gap-2.5"
            >
              <Avatar user={author} size={34} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate font-bold">{author.name}</span>
                <TimeAgo
                  iso={story.createdAt}
                  className="block text-12 text-white/80"
                />
              </span>
            </Link>
            {story.media.kind === "video" && (
              <Tool
                icon={sound ? Volume2 : VolumeX}
                label={sound ? "音を消す" : "音を出す"}
                onClick={() => setSound(!sound)}
              />
            )}
            <Tool
              icon={paused ? Play : Pause}
              label={paused ? "進める" : "止める"}
              onClick={() => setPaused(!paused)}
            />
            {isMine && (
              <Tool
                icon={Trash2}
                label="削除する"
                onClick={() => setRemoving(true)}
              />
            )}
            <Tool icon={X} label="閉じる" onClick={close} />
          </div>
        </div>

        {/* 左3割で戻り、残りで進む。長く押している間は止まる */}
        {(["前へ", "次へ"] as const).map((label, i) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            className={cn(
              "absolute inset-y-24 touch-manipulation select-none outline-offset-[-4px] [-webkit-touch-callout:none]",
              i === 0 ? "left-0 w-[30%]" : "right-0 w-[70%]",
            )}
            onContextMenu={(event) => event.preventDefault()}
            onPointerDown={(event) => {
              pressedAt.current = event.timeStamp;
              setHolding(true);
            }}
            onPointerUp={() => setHolding(false)}
            onPointerCancel={() => setHolding(false)}
            onPointerLeave={() => setHolding(false)}
            onClick={(event) => {
              // 止めるために長く押したときは、離しても進めない
              const held = event.timeStamp - pressedAt.current;
              if (event.detail > 0 && held > 350) return;
              go(i === 0 ? -1 : 1);
            }}
          />
        ))}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 to-transparent px-4 pt-20 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Link
            href={`/genres/${story.genre}`}
            className="pointer-events-auto inline-block text-40"
          >
            <GenreName slug={story.genre} />
          </Link>
          {story.caption && <p className="mt-1.5 text-17">{story.caption}</p>}
          {isMine ? (
            <button
              type="button"
              onClick={() => setListing(true)}
              className="tap pointer-events-auto mt-4 font-bold text-15 underline underline-offset-4"
            >
              {story.viewers?.length ?? 0}人が見ました
            </button>
          ) : (
            <div className="pointer-events-auto mt-4 flex items-center gap-3">
              <span style={{ color: level > 0 ? heat(level) : undefined }}>
                <HornsIcon size={30} filled={level > 0} />
              </span>
              <HornMeter
                level={level}
                label="メロイックの目盛り"
                onChange={(value) => {
                  if (value === level) return;
                  setLevels((all) => ({ ...all, [story.id]: value }));
                  react.mutate({ id: story.id, value });
                }}
                className="flex-1"
              />
              <span className="w-24 text-13">
                <b className="tabular mr-1.5">{level}</b>
                {HORN_WORDS[level]}
              </span>
            </div>
          )}
        </div>
      </article>

      <Dialog
        open={listing}
        onOpenChange={setListing}
        title={`見た人 ${story.viewers?.length ?? 0}`}
      >
        <ul className="space-y-3.5">
          {story.viewers?.map((viewer) => (
            <li key={viewer.id}>
              <UserRow
                user={viewer}
                action={
                  viewer.level ? (
                    <span
                      className="tabular flex items-center gap-1 font-bold"
                      style={{ color: heat(viewer.level) }}
                    >
                      <HornsIcon size={20} filled />
                      {viewer.level}
                    </span>
                  ) : null
                }
              />
            </li>
          ))}
        </ul>
        {story.viewers?.length === 0 && (
          <p className="text-13 text-ink-2">まだだれも見ていません。</p>
        )}
      </Dialog>
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title="ストーリーを削除しますか"
        action="削除する"
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
      >
        見た人の記録も消えます。元には戻せません。
      </ConfirmDialog>
    </div>
  );
}

function Face({
  story,
  videoRef,
  muted,
  onEnd,
}: {
  story: StoryView;
  videoRef: RefObject<HTMLVideoElement | null>;
  muted: boolean;
  onEnd: () => void;
}) {
  const { media, id } = story;
  if (media.kind === "video") {
    return (
      <video
        key={id}
        ref={videoRef}
        src={mediaUrl(media.id)}
        aria-label={media.alt}
        muted={muted}
        playsInline
        autoPlay
        onEnded={onEnd}
        className="absolute inset-0 size-full object-contain"
      />
    );
  }
  return (
    // biome-ignore lint/performance/noImgElement: 画面いっぱいに出すので、縮小していない1枚をそのまま使う
    <img
      key={id}
      src={mediaUrl(media.id)}
      alt={media.alt}
      draggable={false}
      className="absolute inset-0 size-full object-contain"
    />
  );
}

function Tool({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof X;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="tap relative z-20 grid size-10 place-items-center rounded-control hover:bg-white/15"
    >
      <Icon size={21} />
    </button>
  );
}
