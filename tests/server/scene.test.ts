import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  createBand,
  searchBands,
  setBandFollowed,
} from "@/server/services/bands";
import { createGig, listGigs, setAttendance } from "@/server/services/gigs";
import {
  createStory,
  reelOf,
  storyTray,
  viewStory,
} from "@/server/services/stories";
import { follow, setBlocked } from "@/server/services/users";
import { saveVest } from "@/server/services/vest";
import { db, file, HOUR, ids, person, tables } from "./helpers";

const gigAt = (hours: number, bandId: string) =>
  createGig(person(), {
    title: `あと${hours}時間`,
    venue: "倉庫",
    area: "東京",
    doorsAt: null,
    startsAt: new Date(Date.now() + hours * HOUR).toISOString(),
    price: "",
    about: "",
    posterId: null,
    bandIds: [bandId],
  });

describe("バンド", () => {
  test("書き方が違うだけの同じ名前は、二重に登録できない", () => {
    const me = person();
    createBand(me, { name: "Iron Hinge", genres: ["slam"] });
    expect(() =>
      createBand(me, { name: "IRON-HINGE", genres: ["djent"] }),
    ).toThrow("すでに登録");
    expect(searchBands("ironhinge").map((b) => b.name)).toEqual(["Iron Hinge"]);
  });

  test("日本語の名前でもページを持てる", () => {
    const band = createBand(person(), { name: "錆び蝶", genres: ["slam"] });
    expect(band.slug).not.toBe("");
  });
});

describe("ライブ", () => {
  test("開演から6時間までは予定に残り、そのあと記録になる", () => {
    const band = createBand(person(), { name: "Clockwise", genres: ["slam"] });
    const playing = gigAt(-3, band.id);
    const over = gigAt(-7, band.id);
    const me = person();
    expect(ids(listGigs(me, "upcoming"))).toContain(playing.id);
    expect(ids(listGigs(me, "past"))).toContain(over.id);
    expect(() => setAttendance(me, over.id, "interested")).toThrow("参戦した");
    expect(setAttendance(me, over.id, "going").going).toBe(1);
    expect(setAttendance(me, over.id, null).going).toBe(0);
  });
});

describe("パッチGジャン", () => {
  const patch = (kind: "band" | "genre" | "gig", refId: string) => ({
    kind,
    refId,
    shape: "strip" as const,
    color: 0,
    x: 0.5,
    y: 0.5,
    rotation: 0,
    scale: 1,
  });

  test("縫えるのは、追いかけているバンド、好きなジャンル、行ったライブだけ", () => {
    const me = person({ genres: ["slam"] });
    const band = createBand(me, { name: "Needle Bed", genres: ["slam"] });
    const seen = gigAt(-48, band.id);
    const coming = gigAt(48, band.id);
    expect(() => saveVest(me, { patches: [patch("band", band.id)] })).toThrow(
      "縫えるのは",
    );
    setBandFollowed(me, band.slug, true);
    setAttendance(me, seen.id, "going");
    setAttendance(me, coming.id, "going");
    const patches = [
      patch("band", band.id),
      patch("genre", "slam"),
      patch("gig", seen.id),
    ];
    expect(saveVest(me, { patches }).map((p) => p.label)).toEqual([
      "Needle Bed",
      "Slam",
      seen.title,
    ]);
    expect(() => saveVest(me, { patches: [patch("gig", coming.id)] })).toThrow(
      "縫えるのは",
    );
    // 一度縫ったものは、フォローを外しても剥がされない
    setBandFollowed(me, band.slug, false);
    expect(saveVest(me, { patches })).toHaveLength(3);
  });
});

describe("ストーリー", () => {
  const tell = (author: ReturnType<typeof person>) =>
    createStory(author, {
      mediaId: file(author),
      genre: "slam",
      caption: "楽屋",
    });

  test("24時間で見えなくなる", () => {
    const author = person();
    const fan = person();
    follow(fan, author.username);
    tell(author);
    expect(reelOf(fan, author.id)?.stories).toHaveLength(1);
    db.update(tables.stories)
      .set({ expiresAt: new Date(Date.now() - 1) })
      .where(eq(tables.stories.authorId, author.id))
      .run();
    expect(reelOf(fan, author.id)).toBeNull();
    expect(storyTray(fan)).toEqual([]);
  });

  test("見た人と目盛りは、書いた本人にだけ見える", () => {
    const author = person();
    const fan = person();
    follow(fan, author.username);
    tell(author);
    const story = reelOf(fan, author.id)?.stories[0];
    if (!story) throw new Error("ストーリーがない");
    viewStory(fan, story.id, null);
    viewStory(fan, story.id, 9);
    // 見ただけの記録で、返したメロイックは消えない
    viewStory(fan, story.id, null);
    expect(reelOf(fan, author.id)?.stories[0]).toMatchObject({
      seen: true,
      level: 9,
      viewers: null,
    });
    expect(reelOf(author, author.id)?.stories[0].viewers).toMatchObject([
      { id: fan.id, level: 9 },
    ]);
  });

  test("ホームには自分、未読、既読の順に並び、ブロックすると消える", () => {
    const me = person();
    const [read, unread] = [person(), person()];
    for (const other of [read, unread]) {
      follow(me, other.username);
      tell(other);
    }
    tell(me);
    const story = reelOf(me, read.id)?.stories[0];
    if (story) viewStory(me, story.id, null);
    const order = () => storyTray(me).map((r) => r.author.id);
    expect(order()).toEqual([me.id, unread.id, read.id]);
    setBlocked(unread, me.username, true);
    expect(order()).toEqual([me.id, read.id]);
  });
});
