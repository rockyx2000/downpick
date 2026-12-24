"use client";

import {
  Layers,
  LoaderCircle,
  Pause,
  Play,
  Repeat,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MAX_LAYERS, riffPartLabel } from "@/domain/riffs";
import type { RiffLayer, RiffView } from "@/domain/types";
import { formatDuration } from "@/lib/time";
import { useOnHide } from "@/lib/use-event";
import { Avatar } from "@/ui/avatar";
import { ButtonLink, IconButton } from "@/ui/button";
import { toast } from "@/ui/toast";
import {
  DEFAULT_LEVEL,
  type EngineLayer,
  seek,
  setLevel,
  setLoop,
  stop,
  toggle,
  totalDuration,
  useRiffPlayer,
} from "./engine";
import { Lanes } from "./wave";

export function PlayButton({
  riffId,
  layers,
  size = 52,
  label = "リフを再生",
}: {
  riffId: string;
  layers: readonly EngineLayer[];
  size?: number;
  label?: string;
}) {
  const status = useRiffPlayer((s) =>
    s.riffId === riffId ? s.status : "idle",
  );
  const Icon = status === "playing" ? Pause : Play;
  return (
    <button
      type="button"
      aria-label={status === "playing" ? "止める" : label}
      onClick={() => void toggle(riffId, layers)}
      className="tap shrink-0 transition-transform active:scale-95"
      style={{ width: size, height: size * 1.16 }}
    >
      <span className="pick-mask grid size-full place-items-center bg-ink pb-[14%] text-ground">
        {status === "loading" ? (
          <LoaderCircle size={size * 0.4} className="animate-spin" />
        ) : (
          <Icon size={size * 0.4} fill="currentColor" strokeWidth={1.5} />
        )}
      </span>
    </button>
  );
}

function Fader({ layer }: { layer: RiffLayer }) {
  const level = useRiffPlayer((s) => s.levels[layer.mediaId] ?? DEFAULT_LEVEL);
  return (
    <span className="flex w-28 items-center gap-2">
      <input
        type="range"
        min={0}
        max={11}
        step={1}
        value={level}
        aria-label={`${layer.author.name}の${riffPartLabel(layer.part)}の音量`}
        onChange={(event) =>
          setLevel(layer.mediaId, Number(event.currentTarget.value))
        }
        className="fader min-w-0 flex-1"
      />
      <output className="tabular w-4 text-right font-bold text-12">
        {level}
      </output>
    </span>
  );
}

/** リフ。重なった層を1枚の譜面のように縦に並べ、いっしょに鳴らす。 */
export function RiffCard({
  riffId,
  riff,
  mixer = false,
  still = false,
}: {
  riffId: string;
  riff: RiffView;
  /** はじめから音量つまみを出す */
  mixer?: boolean;
  /** 重ねる画面の中で見せるとき。もう一度「重ねる」は出さない */
  still?: boolean;
}) {
  const { layers } = riff;
  const [mixing, setMixing] = useState(mixer);
  const loop = useRiffPlayer((s) => s.loop);
  const error = useRiffPlayer((s) => (s.riffId === riffId ? s.error : null));
  const bpm = layers.find((l) => l.bpm)?.bpm;
  const tuning = layers.find((l) => l.tuning)?.tuning;
  const people = new Set(layers.map((l) => l.author.id)).size;
  useOnHide(() => {
    if (useRiffPlayer.getState().riffId === riffId) stop();
  });
  useEffect(() => {
    if (error) toast(error);
  }, [error]);

  return (
    <div className="bg-surface px-4 py-4 sm:rounded-media">
      <div className="flex items-center gap-4">
        <PlayButton riffId={riffId} layers={layers} />
        <div className="min-w-0 flex-1 leading-snug">
          <p className="font-bold text-15">
            {layers.length > 1
              ? people > 1
                ? `${people}人で重ねたリフ`
                : `${layers.length}本重ねたリフ`
              : `${riffPartLabel(layers[0]?.part ?? "other")}のリフ`}
          </p>
          <p className="tabular flex flex-wrap gap-x-3 text-13 text-ink-2">
            {bpm && <span>{bpm} BPM</span>}
            {tuning && <span>{tuning}</span>}
            <span>{formatDuration(totalDuration(layers))}</span>
          </p>
        </div>
        <IconButton
          icon={Repeat}
          label={loop ? "くり返しをやめる" : "くり返す"}
          pressed={loop}
          onClick={() => setLoop(!loop)}
          size={18}
        />
        {layers.length > 1 && !mixer && (
          <IconButton
            icon={SlidersHorizontal}
            label={mixing ? "音量つまみをしまう" : "音量つまみを出す"}
            pressed={mixing}
            onClick={() => setMixing(!mixing)}
            size={18}
          />
        )}
      </div>

      <div className="mt-4 flex gap-3">
        <ul className="shrink-0">
          {layers.map((layer) => (
            <li key={layer.postId} className="flex h-12 items-center">
              <Link
                href={`/u/${layer.author.username}`}
                title={layer.author.name}
                className="flex items-center gap-2 text-12 text-ink-2 hover:text-ink"
              >
                <Avatar user={layer.author} size={24} />
                <span className="w-14">
                  <span className="sr-only">{layer.author.name}の</span>
                  {riffPartLabel(layer.part)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Lanes
          riffId={riffId}
          layers={layers}
          onSeek={(ms) => void seek(riffId, layers, ms)}
          className="min-w-0 flex-1"
        />
        {mixing && (
          <div className="shrink-0">
            {layers.map((layer) => (
              <div key={layer.postId} className="flex h-12 items-center">
                <Fader layer={layer} />
              </div>
            ))}
          </div>
        )}
      </div>

      {!still && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-13 text-ink-2">
            {riff.stackedBy > 0 && (
              <Link
                href={`/p/${riffId}#stacked`}
                className="underline underline-offset-4 hover:text-ink"
              >
                この上に{riff.stackedBy}本重なっています
              </Link>
            )}
          </p>
          {layers.length < MAX_LAYERS ? (
            <ButtonLink
              href={`/new?over=${riffId}`}
              variant="outline"
              size="sm"
            >
              <Layers size={16} aria-hidden="true" />
              重ねる
            </ButtonLink>
          ) : (
            <span className="text-12 text-ink-3">
              {MAX_LAYERS}層まで重なりました
            </span>
          )}
        </div>
      )}
    </div>
  );
}
