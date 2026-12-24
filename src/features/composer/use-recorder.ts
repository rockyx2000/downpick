"use client";

import { useRef, useState } from "react";
import { RIFF_MAX_MS } from "@/domain/riffs";
import { inputLevel } from "@/lib/audio";
import { useOnHide } from "@/lib/use-event";
import {
  audioContext,
  type EngineLayer,
  play,
  prepare,
  stop as stopPlayer,
  totalDuration,
} from "../riffs/engine";
import { Recorder } from "./recorder";

type Phase = "off" | "opening" | "ready" | "counting" | "recording";
const COUNT_IN = 4;
/** 伴奏が終わってから、余韻のぶんだけ待って自動で止める。 */
const TAIL_MS = 2000;

type Session = {
  bpm: number | null;
  metronome: boolean;
  backing: { riffId: string; layers: readonly EngineLayer[] } | null;
};

export function useRecorder(
  onTake: (samples: Float32Array, sampleRate: number) => void,
) {
  const [phase, setPhase] = useState<Phase>("off");
  const [level, setLevel] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [beat, setBeat] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const recorder = useRef<Recorder | null>(null);
  const frame = useRef(0);
  const followed = useRef(false);

  const close = () => {
    cancelAnimationFrame(frame.current);
    recorder.current?.close();
    recorder.current = null;
    setPhase("off");
    setLevel(0);
  };
  useOnHide(close);

  const open = async (deviceId: string | null = null) => {
    recorder.current?.close();
    recorder.current = null;
    setPhase("opening");
    setError(null);
    try {
      recorder.current = await Recorder.open(deviceId, (peak) =>
        setLevel(inputLevel(peak)),
      );
      const all = await navigator.mediaDevices.enumerateDevices();
      setDevices(all.filter((d) => d.kind === "audioinput" && d.deviceId));
      setPhase("ready");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setPhase("off");
    }
  };

  const finish = () => {
    if (!recorder.current) return;
    cancelAnimationFrame(frame.current);
    stopPlayer();
    const samples = recorder.current.finish(followed.current);
    const { sampleRate } = audioContext();
    setPhase("ready");
    if (samples.length < sampleRate * 0.3) {
      setError("短すぎて録れていません。もう一度録ってください。");
      return;
    }
    close();
    onTake(samples, sampleRate);
  };

  const cancel = () => {
    cancelAnimationFrame(frame.current);
    stopPlayer();
    recorder.current?.finish(false);
    setPhase("ready");
  };

  const start = async ({ bpm, metronome, backing }: Session) => {
    const machine = recorder.current;
    if (!machine) return;
    setError(null);
    const context = audioContext();
    if (backing) await prepare(backing.layers);
    const beatS = bpm ? 60 / bpm : 0;
    const counts = metronome && bpm ? COUNT_IN : 0;
    const countFrom = context.currentTime + 0.15;
    const at = countFrom + counts * beatS;
    const limitMs = backing
      ? Math.min(RIFF_MAX_MS, totalDuration(backing.layers) + TAIL_MS)
      : RIFF_MAX_MS;
    if (metronome && bpm) {
      const beats = counts + Math.ceil(limitMs / 1000 / beatS);
      machine.click(countFrom, bpm, beats);
    }
    if (backing) void play(backing.riffId, backing.layers, 0, at);
    followed.current = metronome || backing !== null;
    machine.start(at);
    setPhase(counts > 0 ? "counting" : "recording");
    setElapsedMs(0);
    setBeat(counts);

    const watch = () => {
      const passed = (context.currentTime - at) * 1000;
      if (passed < 0) {
        setBeat(Math.max(1, Math.ceil(-passed / 1000 / beatS)));
      } else {
        setPhase("recording");
        setElapsedMs(passed);
        if (passed >= limitMs) return finish();
      }
      frame.current = requestAnimationFrame(watch);
    };
    watch();
  };

  return {
    phase,
    level,
    elapsedMs,
    beat,
    error,
    devices,
    open,
    start,
    finish,
    cancel,
    close,
  };
}
