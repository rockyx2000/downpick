import { describe, expect, test } from "vitest";
import {
  cutTake,
  encodeWav,
  inputLevel,
  peaksOf,
  tempoFromTaps,
} from "@/lib/audio";
import {
  formatCount,
  formatDuration,
  fromTokyoInput,
  timeAgo,
} from "@/lib/time";

describe("録音した音", () => {
  test("波形はいちばん大きいところが100になる", () => {
    const samples = new Float32Array(960);
    samples[0] = -0.5;
    samples[500] = 0.25;
    const peaks = peaksOf(samples);
    expect(peaks).toHaveLength(96);
    expect(peaks[0]).toBe(100);
    expect(peaks[50]).toBe(50);
    expect(peaksOf(new Float32Array(960)).every((p) => p === 0)).toBe(true);
  });

  test("WAVの見出しと中身が正しい", () => {
    const view = new DataView(
      encodeWav(new Float32Array([0, 1, -1, 2]), 48_000),
    );
    const text = (at: number) =>
      String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(at + i)));
    expect(text(0)).toBe("RIFF");
    expect(text(8)).toBe("WAVE");
    expect(view.getUint32(24, true)).toBe(48_000);
    expect(view.getUint32(40, true)).toBe(8);
    expect([0, 2, 4, 6].map((i) => view.getInt16(44 + i, true))).toEqual([
      0, 32767, -32768, 32767,
    ]);
  });

  test("曲の頭より前に鳴った分は捨て、最長で切る", () => {
    const chunk = (frame: number, value: number) => ({
      frame,
      samples: new Float32Array(1000).fill(value),
    });
    // 1000Hz なら、なだらかにする5ミリ秒は5サンプル
    const take = cutTake([chunk(0, 0.1), chunk(1000, 0.9)], 500, 10_000, 1000);
    expect(take).toHaveLength(1500);
    expect(take[100]).toBeCloseTo(0.1);
    expect(take[600]).toBeCloseTo(0.9);
    expect(take[0]).toBe(0);
    expect(take[1499]).toBe(0);
    expect(cutTake([chunk(0, 1)], 0, 300, 1000)).toHaveLength(300);
    expect(cutTake([], 500, 300, 1000)).toHaveLength(0);
  });

  test("入力の目盛りは割れるところで11、無音で0", () => {
    expect(inputLevel(0)).toBe(0);
    expect(inputLevel(1)).toBe(11);
    expect(inputLevel(0.5)).toBe(9);
    expect(inputLevel(0.0001)).toBe(0);
  });

  test("3回以上たたくとテンポが出て、間があくと数え直す", () => {
    expect(tempoFromTaps([0, 500])).toBeNull();
    expect(tempoFromTaps([0, 500, 1000, 1500])).toBe(120);
    expect(tempoFromTaps([0, 900, 1800, 9000, 9250, 9500, 9750])).toBe(240);
  });
});

describe("時刻と数", () => {
  const now = Date.parse("2026-12-24T12:00:00+09:00");
  const ago = (ms: number) => timeAgo(new Date(now - ms).toISOString(), now);

  test("経った時間を短く書く", () => {
    expect(ago(20_000)).toBe("いま");
    expect(ago(3 * 60_000)).toBe("3分前");
    expect(ago(5 * 3_600_000)).toBe("5時間前");
    expect(ago(2 * 86_400_000)).toBe("2日前");
    expect(ago(20 * 86_400_000)).toBe("12月4日");
    expect(ago(400 * 86_400_000)).toBe("2025年11月19日");
  });

  test("入力した時刻は、どの国の端末でも日本時間として扱う", () => {
    expect(fromTokyoInput("2027-01-10T17:30").toISOString()).toBe(
      "2027-01-10T08:30:00.000Z",
    );
  });

  test("数と長さを読みやすく書く", () => {
    expect(formatCount(1204)).toBe("1,204");
    expect(formatCount(12_000)).toBe("1.2万");
    expect(formatCount(20_000)).toBe("2万");
    expect(formatDuration(62_000)).toBe("1:02");
  });
});
