"use client";

import { create } from "zustand";
import type { RiffLayer } from "@/domain/types";
import { mediaUrl, toApiError } from "@/lib/api";

/**
 * リフの再生。(ADR 0007)
 * <audio> を並べると層ごとに数十ミリ秒ずれるため、AudioContext を1つだけ使い、
 * 全部の層を同じ時計の上に予約する。
 */
export type EngineLayer = Pick<RiffLayer, "mediaId" | "startMs" | "durationMs">;

type Status = "idle" | "loading" | "playing" | "paused";
type PlayerState = {
  riffId: string | null;
  status: Status;
  durationMs: number;
  loop: boolean;
  /** 層ごとの音量 0〜11。8 が録音そのままの大きさ。 */
  levels: Record<string, number>;
  error: string | null;
};

export const DEFAULT_LEVEL = 8;
const LEAD_S = 0.06;
const LOOKAHEAD_S = 1.2;
const CACHE_SIZE = 24;

export const useRiffPlayer = create<PlayerState>(() => ({
  riffId: null,
  status: "idle",
  durationMs: 0,
  loop: false,
  levels: {},
  error: null,
}));

const toGain = (level: number): number => (level / DEFAULT_LEVEL) ** 2;

export const totalDuration = (layers: readonly EngineLayer[]): number =>
  Math.max(0, ...layers.map((l) => l.startMs + l.durationMs));

let ctx: AudioContext | undefined;
let master: AudioNode | undefined;
const buffers = new Map<string, Promise<AudioBuffer>>();
let layers: readonly EngineLayer[] = [];
let faders = new Map<string, GainNode>();
let sources: AudioBufferSourceNode[] = [];
/** 曲の頭(0ミリ秒)が鳴る、AudioContext 上の時刻 */
let origin = 0;
let scheduledUntil = 0;
let pausedAt = 0;
let ticker: ReturnType<typeof setInterval> | undefined;
let request = 0;

export function audioContext(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: "interactive" });
    // 層を重ねると音量が足されていくので、最後に歪みを防ぐ
    const limiter = new DynamicsCompressorNode(ctx, {
      threshold: -3,
      knee: 2,
      ratio: 16,
      attack: 0.002,
      release: 0.12,
    });
    limiter.connect(ctx.destination);
    master = limiter;
  }
  return ctx;
}

export const decode = async (data: ArrayBuffer): Promise<AudioBuffer> =>
  audioContext().decodeAudioData(data);

function load(mediaId: string): Promise<AudioBuffer> {
  const known = buffers.get(mediaId);
  if (known) {
    // 使った順に並べ直し、古いものから捨てる
    buffers.delete(mediaId);
    buffers.set(mediaId, known);
    return known;
  }
  const loading = fetch(mediaUrl(mediaId)).then(async (response) => {
    if (!response.ok) throw await toApiError(response);
    return decode(await response.arrayBuffer());
  });
  loading.catch(() => buffers.delete(mediaId));
  buffers.set(mediaId, loading);
  const oldest = buffers.keys().next().value;
  if (buffers.size > CACHE_SIZE && oldest) buffers.delete(oldest);
  return loading;
}

/** 鳴らす前に読み終えておく。録音の頭出しを遅らせないため。 */
export const prepare = async (next: readonly EngineLayer[]): Promise<void> => {
  await Promise.all(next.map((l) => load(l.mediaId)));
};

/** 録音した直後の音など、サーバーにまだ無いものを直接渡す。 */
export const preload = (mediaId: string, buffer: AudioBuffer): void => {
  buffers.set(mediaId, Promise.resolve(buffer));
};

function silence(): void {
  for (const source of sources) {
    source.onended = null;
    source.stop();
    source.disconnect();
  }
  sources = [];
  clearInterval(ticker);
}

/** 1周ぶんの音を予約する。fromMs は途中から鳴らすときの位置。 */
async function schedule(startAt: number, fromMs: number): Promise<void> {
  const context = audioContext();
  const ready = await Promise.all(layers.map((l) => load(l.mediaId)));
  layers.forEach((layer, i) => {
    const fader = faders.get(layer.mediaId);
    if (!fader) return;
    const lead = (layer.startMs - fromMs) / 1000;
    if (-lead >= ready[i].duration) return;
    const source = new AudioBufferSourceNode(context, { buffer: ready[i] });
    source.connect(fader);
    source.start(startAt + Math.max(0, lead), Math.max(0, -lead));
    sources.push(source);
  });
}

const nowMs = (): number =>
  ctx ? (ctx.currentTime - (ctx.outputLatency || 0) - origin) * 1000 : 0;

/** いまの再生位置(ミリ秒)。描画のたびに読む。 */
export function position(): number {
  const { status, durationMs, loop } = useRiffPlayer.getState();
  if (status !== "playing" || durationMs === 0) return pausedAt;
  const at = Math.max(0, nowMs());
  return loop ? at % durationMs : Math.min(durationMs, at);
}

/** at を渡すと、その時刻ちょうどに頭が鳴る。録音の伴奏に使う。 */
async function start(fromMs: number, at = 0): Promise<void> {
  const mine = ++request;
  silence();
  const context = audioContext();
  await Promise.all([context.resume(), ...layers.map((l) => load(l.mediaId))]);
  if (mine !== request) return;
  const { durationMs } = useRiffPlayer.getState();
  const t0 = Math.max(at, context.currentTime + LEAD_S);
  origin = t0 - fromMs / 1000;
  await schedule(t0, fromMs);
  scheduledUntil = origin + durationMs / 1000;
  useRiffPlayer.setState({ status: "playing", error: null });
  ticker = setInterval(() => {
    const { loop, durationMs: total } = useRiffPlayer.getState();
    if (loop && scheduledUntil - context.currentTime < LOOKAHEAD_S) {
      void schedule(scheduledUntil, 0);
      scheduledUntil += total / 1000;
    } else if (!loop && context.currentTime > scheduledUntil + 0.05) {
      stop();
    }
  }, 200);
}

export async function play(
  riffId: string,
  next: readonly EngineLayer[],
  fromMs = 0,
  at?: number,
): Promise<void> {
  const context = audioContext();
  const state = useRiffPlayer.getState();
  layers = next;
  faders = new Map(
    next.map(({ mediaId }) => {
      const level = state.levels[mediaId] ?? DEFAULT_LEVEL;
      const node = new GainNode(context, { gain: toGain(level) });
      if (master) node.connect(master);
      return [mediaId, node];
    }),
  );
  useRiffPlayer.setState({
    riffId,
    status: "loading",
    durationMs: totalDuration(next),
    error: null,
  });
  pausedAt = fromMs;
  try {
    await start(fromMs, at);
  } catch (error) {
    silence();
    useRiffPlayer.setState({
      status: "idle",
      error:
        error instanceof Error ? error.message : "音を読み込めませんでした。",
    });
  }
}

export function pause(): void {
  if (useRiffPlayer.getState().status !== "playing") return;
  pausedAt = position();
  request++;
  silence();
  useRiffPlayer.setState({ status: "paused" });
}

export function stop(): void {
  request++;
  silence();
  pausedAt = 0;
  useRiffPlayer.setState({ status: "idle" });
}

export async function toggle(
  riffId: string,
  next: readonly EngineLayer[],
): Promise<void> {
  const state = useRiffPlayer.getState();
  if (state.riffId === riffId && state.status === "playing") return pause();
  if (state.riffId === riffId && state.status === "paused") {
    return play(riffId, next, pausedAt);
  }
  return play(riffId, next);
}

export async function seek(
  riffId: string,
  next: readonly EngineLayer[],
  ms: number,
): Promise<void> {
  const { riffId: current, status } = useRiffPlayer.getState();
  if (current === riffId && status === "paused") {
    pausedAt = ms;
    useRiffPlayer.setState({ status: "paused" });
    return;
  }
  return play(riffId, next, ms);
}

export function setLevel(mediaId: string, level: number): void {
  useRiffPlayer.setState((s) => ({
    levels: { ...s.levels, [mediaId]: level },
  }));
  const fader = faders.get(mediaId);
  if (ctx && fader) {
    fader.gain.setTargetAtTime(toGain(level), ctx.currentTime, 0.015);
  }
}

export function setLoop(loop: boolean): void {
  const at = position();
  useRiffPlayer.setState({ loop });
  // 何周もしたあとで切ると終わりの時刻が合わなくなるので、いまの位置から数え直す
  if (!loop && ctx && useRiffPlayer.getState().status === "playing") {
    void start(at);
  }
}
