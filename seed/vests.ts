import type { VestPatch } from "@/domain/types";

type SeedPatch = Pick<VestPatch, "kind" | "shape" | "color" | "x" | "y"> & {
  /** バンド名 / ジャンルの slug / ライブのキー */
  ref: string;
  rotation?: number;
  scale?: number;
};

const p = (
  kind: SeedPatch["kind"],
  ref: string,
  shape: SeedPatch["shape"],
  color: number,
  x: number,
  y: number,
  rotation = 0,
  scale = 1,
): SeedPatch => ({ kind, ref, shape, color, x, y, rotation, scale });

export const VESTS: Record<string, SeedPatch[]> = {
  aki_eleven: [
    p("band", "夜光虫の骨", "back", 5, 0.5, 0.45, -1, 1),
    p("band", "At the Gates", "strip", 0, 0.5, 0.17, 2, 1.1),
    p("band", "首都高デスマーチ", "strip", 2, 0.36, 0.72, -3, 1),
    p("genre", "blackgaze", "strip", 1, 0.68, 0.71, 4, 0.85),
    p("gig", "weekday_doom", "round", 3, 0.29, 0.86, -6, 0.9),
    p("band", "Metallica", "strip", 0, 0.66, 0.84, -2, 0.95),
  ],
  patch_sachiko: [
    p("band", "Iron Maiden", "back", 0, 0.5, 0.44, 0, 1.08),
    p("band", "Judas Priest", "strip", 3, 0.5, 0.14, 0, 1.15),
    p("band", "Diamond Head", "strip", 5, 0.29, 0.7, -2, 0.95),
    p("band", "ANTHEM", "strip", 1, 0.7, 0.7, 2, 1),
    p("band", "Voltage Shrine", "shield", 2, 0.25, 0.86, -4, 0.95),
    p("genre", "nwobhm", "strip", 4, 0.5, 0.79, 1, 0.9),
    p("gig", "tekkosai26", "round", 6, 0.75, 0.86, 5, 1),
    p("band", "轟音寺", "square", 7, 0.5, 0.91, -1, 0.8),
  ],
  hirano_1983: [
    p("band", "LOUDNESS", "back", 3, 0.5, 0.43, 0, 1),
    p("band", "ANTHEM", "strip", 0, 0.5, 0.15, 0, 1.1),
    p("band", "44MAGNUM", "strip", 1, 0.32, 0.72, -2, 1),
    p("genre", "japanese-metal", "strip", 2, 0.69, 0.73, 2, 0.9),
    p("gig", "tekkosai26", "round", 6, 0.5, 0.86, 0, 1),
  ],
  kamisori_ryo: [
    p("band", "Power Trip", "back", 2, 0.5, 0.45, -2, 1),
    p("band", "D.R.I.", "square", 0, 0.24, 0.2, -8, 1),
    p("band", "Slayer", "strip", 3, 0.6, 0.15, 4, 1),
    p("band", "花粉症", "strip", 1, 0.35, 0.74, 6, 1),
    p("genre", "crossover-thrash", "strip", 7, 0.67, 0.76, -5, 1),
    p("band", "首都高デスマーチ", "shield", 2, 0.5, 0.9, 3, 0.9),
  ],
  jun_osdm: [
    p("band", "Entombed", "back", 4, 0.5, 0.45, 0, 1),
    p("band", "Coffins", "strip", 0, 0.5, 0.15, -2, 1),
    p("band", "Tomb Mold", "strip", 5, 0.33, 0.74, 2, 1),
    p("genre", "swedish-death-metal", "strip", 3, 0.68, 0.76, -3, 0.95),
    p("band", "Hollow Pagoda", "round", 7, 0.5, 0.88, 4, 0.9),
  ],
};

/** 終わったライブに誰が行ったか。 */
export const ATTENDED: Record<string, string[]> = {
  on: [
    "aki_eleven",
    "yui_afterglow",
    "lea_nordlys",
    "mori_no_oku",
    "ken_to_shinichi",
    "rust_and_noise",
  ],
  coil: [
    "aki_eleven",
    "nao_lowtune",
    "takt_prog",
    "thall_watch",
    "emi_overclock",
  ],
  tekkosai26: [
    "aki_eleven",
    "patch_sachiko",
    "hirano_1983",
    "kamisori_ryo",
    "yuzu_kawaii",
    "ken_to_shinichi",
    "gan_drums",
    "numetal_papa",
    "goto_bass",
    "mizuki_scream",
  ],
  weekday_doom: [
    "aki_eleven",
    "tama_and_fuzz",
    "goto_bass",
    "vinyl_marumaru",
    "patch_sachiko",
  ],
  matsuri25: ["aki_eleven", "nao_lowtune", "emi_overclock", "rust_and_noise"],
};

export const GOING: Record<string, string[]> = {
  tekkosai27: [
    "aki_eleven",
    "patch_sachiko",
    "hirano_1983",
    "yuzu_kawaii",
    "numetal_papa",
    "kamisori_ryo",
    "gan_drums",
    "ken_to_shinichi",
    "lea_nordlys",
    "goto_bass",
    "mizuki_scream",
  ],
  goonji: ["doom_ramen", "tama_and_fuzz", "vinyl_marumaru", "goto_bass"],
  todai: ["yui_afterglow", "mori_no_oku", "nao_lowtune", "emi_overclock"],
  shuden: [
    "aki_eleven",
    "kamisori_ryo",
    "grind_38sec",
    "gan_drums",
    "patch_sachiko",
  ],
  eleven: ["patch_sachiko", "hirano_1983", "ken_to_shinichi"],
  kafun: ["grind_38sec", "kamisori_ryo", "yuzu_kawaii"],
  kabuto: ["emi_overclock", "yuzu_kawaii", "nao_lowtune", "takt_prog"],
  stairs: ["rust_and_noise", "jun_osdm", "vinyl_marumaru"],
  bonen: ["grind_38sec", "gan_drums", "slam_kenta", "yuzu_kawaii"],
};
