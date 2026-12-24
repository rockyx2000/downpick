import { PEAK_COUNT } from "@/domain/riffs";

/** 波形の山。いちばん大きいところが 100 になるように揃える。 */
export function peaksOf(samples: Float32Array, count = PEAK_COUNT): number[] {
  const step = samples.length / count;
  const raw = Array.from({ length: count }, (_, i) => {
    let top = 0;
    const end = Math.floor((i + 1) * step);
    for (let at = Math.floor(i * step); at < end; at++) {
      const size = Math.abs(samples[at]);
      if (size > top) top = size;
    }
    return top;
  });
  const loudest = Math.max(...raw);
  return raw.map((v) => (loudest === 0 ? 0 : Math.round((v / loudest) * 100)));
}

export function toMono(buffer: AudioBuffer): Float32Array {
  const mono = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < mono.length; i++) {
      mono[i] += channel[i] / buffer.numberOfChannels;
    }
  }
  return mono;
}

/** 16bit・モノラルの WAV にする。 */
export function encodeWav(
  samples: Float32Array,
  sampleRate: number,
): ArrayBuffer {
  const bytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + bytes);
  const view = new DataView(buffer);
  const text = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(at + i, value.charCodeAt(i));
    }
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, bytes, true);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.min(1, Math.max(-1, samples[i]));
    view.setInt16(
      44 + i * 2,
      Math.round(v < 0 ? v * 0x8000 : v * 0x7fff),
      true,
    );
  }
  return buffer;
}

/** 入力の大きさを 0〜11 にする。11 で音割れ、1目盛りは 4dB。 */
export const inputLevel = (peak: number): number =>
  peak <= 0
    ? 0
    : Math.min(11, Math.max(0, Math.round(11 + (20 * Math.log10(peak)) / 4)));

/** たたいた時刻(ミリ秒)の並びからテンポを出す。2秒あいたら数え直す。 */
export function tempoFromTaps(taps: readonly number[]): number | null {
  const gap = taps.findLastIndex((t, i) => i > 0 && t - taps[i - 1] > 2000);
  const run = taps.slice(Math.max(0, gap)).slice(-9);
  if (run.length < 3) return null;
  const beat = (run[run.length - 1] - run[0]) / (run.length - 1);
  return Math.min(400, Math.max(20, Math.round(60_000 / beat)));
}

/**
 * 録音のうち、曲の頭(from)から始まる部分だけを切り出す。
 * 端で「プツッ」と鳴らないよう、最初と最後の5ミリ秒をなだらかにする。
 */
export function cutTake(
  chunks: readonly { frame: number; samples: Float32Array }[],
  from: number,
  maxFrames: number,
  sampleRate: number,
): Float32Array {
  const last = chunks.at(-1);
  const end = last ? last.frame + last.samples.length : from;
  const take = new Float32Array(Math.max(0, Math.min(maxFrames, end - from)));
  for (const { frame, samples } of chunks) {
    const skip = Math.max(0, from - frame);
    const at = Math.max(0, frame - from);
    if (skip >= samples.length || at >= take.length) continue;
    take.set(samples.subarray(skip, skip + take.length - at), at);
  }
  const fade = Math.min(Math.round(sampleRate * 0.005), take.length >> 1);
  for (let i = 0; i < fade; i++) {
    take[i] *= i / fade;
    take[take.length - 1 - i] *= i / fade;
  }
  return take;
}
