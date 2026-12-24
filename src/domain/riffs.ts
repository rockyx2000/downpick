export const RIFF_PARTS = [
  { key: "guitar", label: "ギター" },
  { key: "bass", label: "ベース" },
  { key: "drums", label: "ドラム" },
  { key: "vocal", label: "ボーカル" },
  { key: "synth", label: "鍵盤" },
  { key: "other", label: "その他" },
] as const;
export type RiffPart = (typeof RIFF_PARTS)[number]["key"];
export const riffPartLabel = (key: string): string =>
  RIFF_PARTS.find((p) => p.key === key)?.label ?? "その他";

export const TUNINGS = [
  "E標準",
  "E♭標準",
  "D標準",
  "ドロップD",
  "ドロップC",
  "C標準",
  "ドロップB",
  "B標準(7弦)",
  "ドロップA",
  "F♯標準(8弦)",
  "ドロップE",
] as const;

/** リフの長さの上限。1曲まるごとではなく、断片を持ち寄る場所にする。(ADR 0007) */
export const RIFF_MAX_MS = 60_000;
export const PEAK_COUNT = 96;
/** 重ねられる層の深さの上限。 */
export const MAX_LAYERS = 6;
