import { describe, expect, test } from "vitest";
import { FLAT_EQ } from "@/domain/eq";
import { similarGenres } from "@/domain/genres";
import {
  type Candidate,
  diversify,
  followingFeed,
  type Ranked,
  recommendedFeed,
  saveEq,
  scorePost,
  type Taste,
} from "@/server/services/feed";
import { setHorns } from "@/server/services/posts";
import { follow } from "@/server/services/users";
import { backdate, HOUR, ids, person, photo, riff } from "./helpers";

const now = Date.now();
const taste: Taste = {
  viewerId: "me",
  eq: FLAT_EQ,
  genres: [],
  following: new Set(),
  bands: new Set(),
};
const candidate: Candidate = {
  id: "p",
  authorId: "a",
  genre: "death-metal",
  createdAt: now,
  hornTotal: 0,
  comments: 0,
  bandIds: [],
};
const score = (post: Partial<Candidate> = {}, my: Partial<Taste> = {}) =>
  scorePost({ ...candidate, ...post }, { ...taste, ...my }, now);

describe("おすすめの点数", () => {
  test("EQを0にした系統は、どれだけ人気でも出ない", () => {
    const eq = { ...FLAT_EQ, death: 0 };
    expect(score({ hornTotal: 9999 }, { eq })).toBeNull();
  });

  test("EQを上げるほど、新しいほど、反応があるほど高い", () => {
    const base = score()?.score ?? 0;
    expect(score({}, { eq: { ...FLAT_EQ, death: 11 } })?.score).toBeGreaterThan(
      base,
    );
    expect(score({ createdAt: now - 30 * HOUR })?.score).toBeLessThan(base);
    expect(score({ hornTotal: 110 })?.score).toBeGreaterThan(base);
  });

  test("人気は対数で効くので、100倍のメロイックでも3倍にはならない", () => {
    const small = score({ hornTotal: 11 })?.score ?? 0;
    const large = score({ hornTotal: 1100 })?.score ?? 0;
    expect(large / small).toBeLessThan(3);
  });

  test("いちばん強いつながりを理由にする", () => {
    expect(score()?.reason).toBe("eq");
    const near = similarGenres(candidate.genre, 1)[0].slug;
    expect(score({}, { genres: [near] })?.reason).toBe("similar");
    expect(score({}, { genres: ["death-metal"] })?.reason).toBe("genre");
    const bands = new Set(["b"]);
    expect(score({ bandIds: ["b"] }, { bands })?.reason).toBe("band");
    const following = new Set(["a"]);
    expect(score({ bandIds: ["b"] }, { bands, following })?.reason).toBe(
      "following",
    );
  });
});

describe("並べ直し", () => {
  const ranked = (id: string, value: number, familiar = false): Ranked => ({
    id,
    score: value,
    reason: familiar ? "following" : "eq",
    of: "",
  });

  test("同じ人の投稿は続きにくい", () => {
    const list = [ranked("a1", 10), ranked("a2", 9), ranked("b1", 5)];
    const info = new Map([
      ["a1", { authorId: "a", family: "death" }],
      ["a2", { authorId: "a", family: "death" }],
      ["b1", { authorId: "b", family: "black" }],
    ]);
    expect(ids(diversify(list, info))).toEqual(["a1", "b1", "a2"]);
  });

  test("知り合いが3件続いたら、次は新しい顔", () => {
    const friends = [9, 8, 7, 6, 5].map((n) => ranked(`f${n}`, n, true));
    const list = [...friends, ranked("new", 0.1)];
    const info = new Map(
      list.map((r) => [r.id, { authorId: r.id, family: r.id }]),
    );
    const order = ids(diversify(list, info));
    expect(order[3]).toBe("new");
    expect(order).toHaveLength(6);
  });
});

describe("フィード", () => {
  test("続きを読んでも重ならず、あとから来た投稿で並びがずれない", () => {
    const me = person({ genres: ["power-metal"] });
    for (let i = 0; i < 14; i++) {
      backdate(photo(person(), { genre: "power-metal" }), i + 1);
    }
    const first = recommendedFeed(me.id, undefined, 5);
    photo(person(), { genre: "power-metal" });
    const second = recommendedFeed(
      me.id,
      first.nextCursor ?? undefined,
      5,
      Date.now() + HOUR,
    );
    const seen = [...ids(first.items), ...ids(second.items)];
    expect(new Set(seen).size).toBe(10);
    expect(first.items.every((p) => p.reason !== null)).toBe(true);
  });

  test("自分の投稿と、EQで消した系統は出ない", () => {
    const me = person({ genres: ["slam"] });
    const mine = photo(me, { genre: "slam" });
    const loud = photo(person(), { genre: "slam" });
    const all = () => ids(recommendedFeed(me.id, undefined, 100).items);
    expect(all()).toContain(loud.id);
    expect(all()).not.toContain(mine.id);

    saveEq(me.id, { ...FLAT_EQ, death: 0 });
    expect(all()).not.toContain(loud.id);
    const silent = Object.fromEntries(
      Object.keys(FLAT_EQ).map((key) => [key, 0]),
    ) as typeof FLAT_EQ;
    saveEq(me.id, silent);
    expect(all()).toEqual([]);
  });

  test("重ねられたリフは、いちばん上の1本だけが並ぶ", () => {
    const me = person({ genres: ["thall"] });
    const base = riff(person(), { genre: "thall" });
    const top = riff(person(), { genre: "thall", over: base.id });
    const list = ids(recommendedFeed(me.id, undefined, 100).items);
    expect(list).toContain(top.id);
    expect(list).not.toContain(base.id);
  });

  test("フォロー中は、人気もEQも関係なく新しい順", () => {
    const me = person();
    const friend = person();
    const stranger = person();
    follow(me, friend.username);
    const old = backdate(photo(friend, { genre: "slam" }), 5);
    const recent = backdate(photo(friend, { genre: "drone-metal" }), 1);
    const mine = backdate(photo(me), 3);
    photo(stranger);
    setHorns(stranger, old.id, 11);
    saveEq(me.id, { ...FLAT_EQ, doom: 0 });
    expect(ids(followingFeed(me.id).items)).toEqual([
      recent.id,
      mine.id,
      old.id,
    ]);
  });
});
