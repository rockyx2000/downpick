"use client";

import { FileAudio, Mic, RotateCcw, Square } from "lucide-react";
import { useRef, useState } from "react";
import {
  PEAK_COUNT,
  RIFF_MAX_MS,
  RIFF_PARTS,
  type RiffPart,
  TUNINGS,
} from "@/domain/riffs";
import type { PostView } from "@/domain/types";
import { encodeWav, peaksOf, tempoFromTaps, toMono } from "@/lib/audio";
import { cn } from "@/lib/cn";
import { newId } from "@/lib/id";
import { formatDuration } from "@/lib/time";
import { useOnHide } from "@/lib/use-event";
import { Button } from "@/ui/button";
import { inputClass, TextField } from "@/ui/field";
import { heat } from "@/ui/heat";
import { SwitchRow } from "@/ui/switch";
import {
  decode,
  type EngineLayer,
  play,
  position,
  preload,
  seek,
  stop,
  totalDuration,
  useRiffPlayer,
} from "../riffs/engine";
import { PlayButton } from "../riffs/riff-card";
import { Lanes } from "../riffs/wave";
import { useRecorder } from "./use-recorder";

/** まだ送っていないリフ。音はブラウザの中だけにある。 */
export type RiffDraft = {
  key: string;
  file: Blob;
  name: string;
  durationMs: number;
  peaks: number[];
};

export type RiffForm = {
  draft: RiffDraft | null;
  part: RiffPart;
  bpm: string;
  tuning: string;
  /** 重ねるときの微調整(ミリ秒) */
  nudgeMs: number;
};

const NUDGE = 300;
const PREVIEW = "draft";

export const toBpm = (value: string): number | null => {
  const bpm = Math.round(Number(value));
  return value.trim() !== "" && bpm >= 20 && bpm <= 400 ? bpm : null;
};

/** 下の層と、いま録った層を1つの時間軸に並べる。 */
function stack(base: PostView | null, draft: RiffDraft, nudgeMs: number) {
  const layers = [
    ...(base?.riff?.layers ?? []),
    {
      mediaId: draft.key,
      peaks: draft.peaks,
      durationMs: draft.durationMs,
      startMs: nudgeMs,
    },
  ];
  const earliest = Math.min(0, nudgeMs);
  return layers.map((l) => ({ ...l, startMs: l.startMs - earliest }));
}

export function RiffInput({
  base,
  form,
  onChange,
}: {
  base: PostView | null;
  form: RiffForm;
  onChange: (change: Partial<RiffForm>) => void;
}) {
  const { draft } = form;
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-1.5 font-bold text-13">パート</legend>
        <div className="flex flex-wrap gap-1.5">
          {RIFF_PARTS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={form.part === key}
              onClick={() => onChange({ part: key })}
              className={cn(
                "h-9 rounded-chip border px-3.5 text-15",
                form.part === key
                  ? "border-ink bg-ink font-bold text-ground"
                  : "border-line-strong hover:border-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-4">
        <Tempo value={form.bpm} onChange={(bpm) => onChange({ bpm })} />
        <label className="block">
          <span className="mb-1.5 block font-bold text-13">
            チューニング
            <span className="ml-2 font-normal text-12 text-ink-3">任意</span>
          </span>
          <select
            value={form.tuning}
            onChange={(event) =>
              onChange({ tuning: event.currentTarget.value })
            }
            className={cn(inputClass, "h-11")}
          >
            <option value="">書かない</option>
            {TUNINGS.map((tuning) => (
              <option key={tuning}>{tuning}</option>
            ))}
          </select>
        </label>
      </div>
      {draft ? (
        <Preview base={base} draft={draft} form={form} onChange={onChange} />
      ) : (
        <Source
          base={base}
          bpm={toBpm(form.bpm)}
          onDraft={(next) => onChange({ draft: next, nudgeMs: 0 })}
        />
      )}
    </div>
  );
}

function Tempo({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [taps, setTaps] = useState<number[]>([]);
  return (
    <div className="flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <TextField
          label="BPM"
          optional
          inputMode="numeric"
          value={value}
          onChange={(event) =>
            onChange(event.currentTarget.value.replace(/\D/g, "").slice(0, 3))
          }
        />
      </div>
      <Button
        variant="outline"
        className="mb-1 h-11"
        onPointerDown={() => {
          const next = [...taps, performance.now()].slice(-12);
          setTaps(next);
          const bpm = tempoFromTaps(next);
          if (bpm) onChange(String(bpm));
        }}
      >
        たたいて測る
      </Button>
    </div>
  );
}

function Source({
  base,
  bpm,
  onDraft,
}: {
  base: PostView | null;
  bpm: number | null;
  onDraft: (draft: RiffDraft) => void;
}) {
  const [metronome, setMetronome] = useState(true);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const layers = base?.riff?.layers ?? [];

  const recorder = useRecorder((samples, sampleRate) => {
    const buffer = new AudioBuffer({ length: samples.length, sampleRate });
    buffer.getChannelData(0).set(samples);
    const key = newId();
    preload(key, buffer);
    onDraft({
      key,
      file: new Blob([encodeWav(samples, sampleRate)], { type: "audio/wav" }),
      name: "riff.wav",
      durationMs: Math.round(buffer.duration * 1000),
      peaks: peaksOf(samples),
    });
  });

  const choose = async (file: File) => {
    setProblem(null);
    setReading(true);
    try {
      const buffer = await decode(await file.arrayBuffer());
      if (buffer.duration * 1000 > RIFF_MAX_MS + 500) {
        setProblem(
          `リフは${RIFF_MAX_MS / 1000}秒までです。いちばん聴かせたいところを切り出してください。`,
        );
        return;
      }
      const key = newId();
      preload(key, buffer);
      onDraft({
        key,
        file,
        name: file.name,
        durationMs: Math.round(buffer.duration * 1000),
        peaks: peaksOf(toMono(buffer), PEAK_COUNT),
      });
    } catch {
      setProblem(
        "音声を読み取れませんでした。WAV、MP3、M4A、FLAC、OGG のどれかを選んでください。",
      );
    } finally {
      setReading(false);
    }
  };

  if (recorder.phase === "off" || recorder.phase === "opening") {
    return (
      <div>
        <div className="grid gap-3 sm:grid-cols-2">
          <SourceButton
            icon={Mic}
            title="録音する"
            busy={recorder.phase === "opening"}
            onClick={() => void recorder.open()}
          >
            マイクか、つないだオーディオインターフェースから
          </SourceButton>
          <SourceButton
            icon={FileAudio}
            title="音声ファイルを選ぶ"
            busy={reading}
            onClick={() => picker.current?.click()}
          >
            WAV、MP3、M4A、FLAC、OGG。60秒まで
          </SourceButton>
        </div>
        <input
          ref={picker}
          type="file"
          accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg"
          aria-label="音声ファイル"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void choose(file);
          }}
        />
        <Problem text={problem ?? recorder.error} />
      </div>
    );
  }

  const { phase } = recorder;
  const limit = base
    ? Math.min(RIFF_MAX_MS, totalDuration(layers))
    : RIFF_MAX_MS;
  return (
    <div className="rounded-media bg-surface p-5">
      <div className="flex min-h-20 items-center gap-6">
        <p
          aria-live="polite"
          className="voice tabular w-32 text-64"
          style={{ fontStretch: "80%", fontWeight: 840 }}
        >
          {phase === "counting"
            ? recorder.beat
            : formatDuration(phase === "recording" ? recorder.elapsedMs : 0)}
        </p>
        <InputMeter level={recorder.level} />
      </div>
      {phase === "ready" ? (
        <div className="mt-4 space-y-4">
          {recorder.devices.length > 1 && (
            <label className="block text-13">
              <span className="mb-1 block font-bold">入力</span>
              <select
                className={cn(inputClass, "h-10")}
                onChange={(event) =>
                  void recorder.open(event.currentTarget.value)
                }
              >
                {recorder.devices.map((device) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label || "名前のない入力"}
                  </option>
                ))}
              </select>
            </label>
          )}
          <SwitchRow
            label="メトロノーム"
            hint={
              bpm
                ? "4拍のカウントのあとに録り始めます"
                : "BPMを入れると使えます"
            }
            checked={metronome && bpm !== null}
            onChange={setMetronome}
          />
          <p className="text-13 text-ink-2">
            {(base || (metronome && bpm)) &&
              "ヘッドホンをつけてください。スピーカーの音もマイクに入ります。"}
            {base && "元のリフを鳴らしながら録り、終わると自動で止まります。"}
          </p>
          <div className="flex gap-2">
            <Button
              size="lg"
              className="flex-1"
              onClick={() =>
                void recorder.start({
                  bpm,
                  metronome: metronome && bpm !== null,
                  backing: base ? { riffId: "backing", layers } : null,
                })
              }
            >
              <Mic size={18} aria-hidden="true" />
              録り始める
            </Button>
            <Button size="lg" variant="quiet" onClick={recorder.close}>
              やめる
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-2">
          <Button
            size="lg"
            className="flex-1"
            disabled={phase === "counting"}
            onClick={recorder.finish}
          >
            <Square size={16} fill="currentColor" aria-hidden="true" />
            止める
          </Button>
          <Button size="lg" variant="quiet" onClick={recorder.cancel}>
            録り直す
          </Button>
          <span className="tabular ml-auto text-13 text-ink-2">
            {formatDuration(limit)}まで
          </span>
        </div>
      )}
      <Problem text={recorder.error} />
    </div>
  );
}

function SourceButton({
  icon: Icon,
  title,
  children,
  busy,
  onClick,
}: {
  icon: typeof Mic;
  title: string;
  children: string;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="rounded-media border border-line-strong p-5 text-left transition-colors hover:border-ink hover:bg-surface disabled:opacity-45"
    >
      <Icon size={26} strokeWidth={1.75} aria-hidden="true" />
      <span className="mt-3 block font-bold text-17">{title}</span>
      <span className="block text-13 text-ink-2">{children}</span>
    </button>
  );
}

/** 入力の大きさ。11まで光ったら音割れ。 */
function InputMeter({ level }: { level: number }) {
  return (
    <div className="flex-1">
      {/* biome-ignore lint/a11y/useSemanticElements: 11段を1本ずつ塗り分けるので、<meter> の見た目では作れない */}
      <div
        role="meter"
        aria-label="入力の大きさ"
        aria-valuemin={0}
        aria-valuemax={11}
        aria-valuenow={level}
        className="flex h-9 items-end gap-[3px]"
      >
        {Array.from({ length: 11 }, (_, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: 1〜11の決まった目盛り
            key={i}
            className="flex-1 rounded-[2px]"
            style={{
              height: `${40 + i * 6}%`,
              background: i < level ? heat(i + 1) : "var(--line)",
            }}
          />
        ))}
      </div>
      <p className="mt-1.5 text-12 text-ink-2">
        {level >= 11
          ? "音が割れています。入力を下げてください"
          : "強く弾いて8か9になるくらいが目安です"}
      </p>
    </div>
  );
}

function Preview({
  base,
  draft,
  form,
  onChange,
}: {
  base: PostView | null;
  draft: RiffDraft;
  form: RiffForm;
  onChange: (change: Partial<RiffForm>) => void;
}) {
  const layers = stack(base, draft, form.nudgeMs);
  useOnHide(() => {
    if (useRiffPlayer.getState().riffId === PREVIEW) stop();
  });
  const nudge = (nudgeMs: number) => {
    onChange({ nudgeMs });
    const { riffId, status } = useRiffPlayer.getState();
    // 鳴らしながら動かしたら、いまの位置から新しいずれで鳴らし直す
    if (riffId === PREVIEW && status === "playing") {
      void play(
        PREVIEW,
        stack(base, draft, nudgeMs) as EngineLayer[],
        position(),
      );
    }
  };
  return (
    <div className="rounded-media bg-surface p-5">
      <div className="flex items-center gap-4">
        <PlayButton riffId={PREVIEW} layers={layers} label="聴いてみる" />
        <div className="min-w-0 flex-1 leading-snug">
          <p className="truncate font-bold text-15">
            {draft.name === "riff.wav" ? "録音したリフ" : draft.name}
          </p>
          <p className="tabular text-13 text-ink-2">
            {formatDuration(draft.durationMs)}
            {base && "。元のリフと重ねて鳴らします"}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            stop();
            onChange({ draft: null, nudgeMs: 0 });
          }}
        >
          <RotateCcw size={15} aria-hidden="true" />
          やり直す
        </Button>
      </div>
      <Lanes
        riffId={PREVIEW}
        layers={layers}
        rowClass={base ? "h-10" : "h-20"}
        onSeek={(ms) => void seek(PREVIEW, layers, ms)}
        className="mt-4"
      />
      {base && (
        <label className="mt-4 block text-13">
          <span className="flex justify-between">
            <span className="font-bold">タイミングを直す</span>
            <output className="tabular text-ink-2">
              {form.nudgeMs === 0
                ? "そのまま"
                : `${Math.abs(form.nudgeMs)}ミリ秒${form.nudgeMs < 0 ? "早く" : "遅く"}`}
            </output>
          </span>
          <input
            type="range"
            min={-NUDGE}
            max={NUDGE}
            step={5}
            value={form.nudgeMs}
            onChange={(event) => nudge(Number(event.currentTarget.value))}
            className="fader mt-1 w-full"
          />
        </label>
      )}
    </div>
  );
}

const Problem = ({ text }: { text: string | null }) =>
  text ? (
    <p role="alert" className="mt-3 text-13 text-danger">
      {text}
    </p>
  ) : null;
