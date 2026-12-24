"use client";

import { RIFF_MAX_MS } from "@/domain/riffs";
import { cutTake } from "@/lib/audio";
import { audioContext } from "../riffs/engine";

type Chunk = { frame: number; samples: Float32Array };

const explain = (error: unknown): string => {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") {
    return "マイクの使用が許可されていません。ブラウザの設定で許可してください。";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "マイクやオーディオインターフェースが見つかりません。";
  }
  return "マイクを使えませんでした。ほかのアプリが使っていないか確認してください。";
};

/**
 * 録音機。再生と同じ AudioContext の時計を使い、伴奏と録音の頭を揃える。(ADR 0007)
 * ブラウザの MediaRecorder は圧縮されるうえに録り始めの時刻がわからないので使わない。
 */
export class Recorder {
  readonly #context: AudioContext;
  readonly #stream: MediaStream;
  readonly #source: MediaStreamAudioSourceNode;
  readonly #tap: AudioWorkletNode;
  #chunks: Chunk[] | null = null;
  #origin = 0;
  #clicks: OscillatorNode[] = [];

  /** つなげなかったときは、画面にそのまま出せる文を持った Error を投げる。 */
  static async open(
    deviceId: string | null,
    onLevel: (peak: number) => void,
  ): Promise<Recorder> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        "このブラウザでは録音できません。音声ファイルを選んでください。",
      );
    }
    const stream = await navigator.mediaDevices
      .getUserMedia({
        audio: {
          ...(deviceId && { deviceId: { exact: deviceId } }),
          // 声を聞きやすくする加工は、歪んだギターを雑音とみなして消してしまう
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      })
      .catch((error: unknown) => {
        throw new Error(explain(error));
      });
    const context = audioContext();
    await context.resume();
    await context.audioWorklet.addModule("/recorder-worklet.js");
    return new Recorder(context, stream, onLevel);
  }

  private constructor(
    context: AudioContext,
    stream: MediaStream,
    onLevel: (peak: number) => void,
  ) {
    this.#context = context;
    this.#stream = stream;
    this.#source = new MediaStreamAudioSourceNode(context, {
      mediaStream: stream,
    });
    this.#tap = new AudioWorkletNode(context, "recorder");
    this.#tap.port.onmessage = ({ data }: MessageEvent<Chunk>) => {
      this.#chunks?.push(data);
      let peak = 0;
      for (const v of data.samples) peak = Math.max(peak, Math.abs(v));
      onLevel(peak);
    };
    this.#source.connect(this.#tap);
    // 何も書き出さないので無音。出力までつながないと処理が回らないブラウザがある
    this.#tap.connect(context.destination);
  }

  /** 音が出てから耳に届き、弾いた音がマイクから戻るまでの遅れ(秒)。 */
  get #latency(): number {
    const { outputLatency, baseLatency } = this.#context;
    const settings: MediaTrackSettings & { latency?: number } =
      this.#stream.getAudioTracks()[0]?.getSettings() ?? {};
    return (outputLatency || baseLatency || 0) + (settings.latency ?? 0);
  }

  /** at が曲の頭になるように録り始める。 */
  start(at: number): void {
    this.#origin = at;
    this.#chunks = [];
  }

  /**
   * 録り終える。followed は、伴奏かメトロノームに合わせて弾いたかどうか。
   * 合わせて弾いた音は機材の遅れのぶん後ろにずれているので、前に詰める。
   */
  finish(followed: boolean): Float32Array {
    const { sampleRate } = this.#context;
    const chunks = this.#chunks ?? [];
    this.#chunks = null;
    this.stopClicks();
    const from = this.#origin + (followed ? this.#latency : 0);
    return cutTake(
      chunks,
      Math.round(from * sampleRate),
      Math.round((RIFF_MAX_MS / 1000) * sampleRate),
      sampleRate,
    );
  }

  /** メトロノーム。4拍ごとに高い音を鳴らす。 */
  click(from: number, bpm: number, beats: number): void {
    for (let i = 0; i < beats; i++) {
      const at = from + (i * 60) / bpm;
      const accent = i % 4 === 0;
      const tone = new OscillatorNode(this.#context, {
        frequency: accent ? 1760 : 1175,
        type: "square",
      });
      const envelope = new GainNode(this.#context, { gain: 0 });
      envelope.gain.setValueAtTime(accent ? 0.16 : 0.1, at);
      envelope.gain.exponentialRampToValueAtTime(0.0005, at + 0.045);
      tone.connect(envelope).connect(this.#context.destination);
      tone.start(at);
      tone.stop(at + 0.05);
      this.#clicks.push(tone);
    }
  }

  stopClicks(): void {
    for (const tone of this.#clicks) {
      tone.disconnect();
    }
    this.#clicks = [];
  }

  close(): void {
    this.stopClicks();
    this.#chunks = null;
    this.#source.disconnect();
    this.#tap.disconnect();
    this.#tap.port.onmessage = null;
    for (const track of this.#stream.getTracks()) track.stop();
  }
}
