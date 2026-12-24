import { describe, expect, test } from "vitest";
import { HOLD_DELAY_MS, levelFromHold } from "@/domain/horns";
import {
  createGigSchema,
  createPostSchema,
  usernameSchema,
} from "@/domain/schemas";
import { extractMentions, extractTags, tokenize } from "@/domain/text";

describe("本文のタグと名指し", () => {
  test("日本語のタグ、全角の#、重なりを扱う", () => {
    expect(extractTags("最高 #夜光虫の骨 #Doom #doom #全角")).toEqual([
      "夜光虫の骨",
      "doom",
      "全角",
    ]);
  });

  test("URLやメールアドレスの途中は拾わない", () => {
    expect(extractTags("https://example.com/#top")).toEqual([]);
    expect(extractMentions("mail@example.com")).toEqual([]);
    expect(extractMentions("ありがとう、@aki_eleven!")).toEqual(["aki_eleven"]);
  });

  test("分けてつなぎ直すと元の文に戻る", () => {
    const text = "見て「#djent」と @nao_lowtune の音。\n次も #thall";
    const tokens = tokenize(text);
    expect(tokens.map((t) => t.value).join("")).toBe(text);
    expect(tokens.filter((t) => t.type === "tag")).toHaveLength(2);
    expect(tokens.filter((t) => t.type === "mention")).toHaveLength(1);
  });
});

describe("メロイックの長押し", () => {
  test("少し待ってから上がり始め、11で止まる", () => {
    expect(levelFromHold(HOLD_DELAY_MS - 1, 0)).toBe(0);
    expect(levelFromHold(HOLD_DELAY_MS, 0)).toBe(1);
    expect(levelFromHold(HOLD_DELAY_MS, 5)).toBe(6);
    expect(levelFromHold(1300, 0)).toBe(11);
    expect(levelFromHold(60_000, 3)).toBe(11);
  });
});

describe("入力の決まり", () => {
  const post = {
    genre: "djent",
    caption: "",
    media: [{ id: "abcdefgh", alt: "" }],
    riff: null,
    trackTitle: "",
    trackArtist: "",
    bandIds: [],
    gigId: null,
    commentsOff: false,
  };
  const riff = {
    mediaId: "abcdefgh",
    part: "guitar",
    bpm: null,
    tuning: null,
    parentId: null,
    offsetMs: 0,
  };
  const messages = (input: unknown) =>
    createPostSchema.safeParse(input).error?.issues.map((i) => i.message) ?? [];

  test("メタルのジャンルがない投稿は通らない", () => {
    expect(messages(post)).toEqual([]);
    expect(messages({ ...post, genre: "city-pop" })).toEqual([
      "ジャンルを選んでください。",
    ]);
  });

  test("中身は写真かリフのどちらか一方", () => {
    expect(messages({ ...post, media: [] })).toHaveLength(1);
    expect(messages({ ...post, riff })).toEqual([
      "リフと写真は、別々に投稿してください。",
    ]);
    expect(messages({ ...post, media: [], riff })).toEqual([]);
  });

  test("まぎらわしいユーザー名は使えない", () => {
    expect(usernameSchema.safeParse("aki_eleven").success).toBe(true);
    for (const name of ["admin", "ab", "Aki", "あき", "a b c"]) {
      expect(usernameSchema.safeParse(name).success, name).toBe(false);
    }
  });

  test("開場は開演より後にできない", () => {
    const gig = {
      title: "灯台",
      venue: "ライブハウス鉄骨",
      area: "名古屋",
      doorsAt: "2027-01-10T18:00:00+09:00",
      startsAt: "2027-01-10T17:30:00+09:00",
      price: "",
      about: "",
      posterId: null,
      bandIds: ["abcdefgh"],
    };
    expect(createGigSchema.safeParse(gig).success).toBe(false);
    expect(
      createGigSchema.safeParse({
        ...gig,
        doorsAt: "2027-01-10T17:00:00+09:00",
      }).success,
    ).toBe(true);
  });
});
