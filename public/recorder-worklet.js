/**
 * マイクの音をそのまま(圧縮せずに)画面側へ渡す。(ADR 0007)
 * 128サンプルごとに送ると毎秒375回になるので、2048サンプルまでためる。
 */
const SIZE = 2048;

class Recorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(SIZE);
    this.filled = 0;
    this.frame = 0;
  }

  process([input]) {
    const frames = input[0]?.length ?? 0;
    if (frames === 0) return true;
    if (this.filled === 0) this.frame = currentFrame;
    for (let i = 0; i < frames; i++) {
      let sum = 0;
      for (const channel of input) sum += channel[i];
      this.buffer[this.filled + i] = sum / input.length;
    }
    this.filled += frames;
    if (this.filled >= SIZE) {
      const samples = this.buffer;
      this.port.postMessage({ frame: this.frame, samples }, [samples.buffer]);
      this.buffer = new Float32Array(SIZE);
      this.filled = 0;
    }
    return true;
  }
}

registerProcessor("recorder", Recorder);
