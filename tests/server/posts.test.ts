import { describe, expect, test } from "vitest";
import { MAX_LAYERS } from "@/domain/riffs";
import { addComment, deleteComment } from "@/server/services/comments";
import {
  listNotifications,
  markNotificationsRead,
  unreadCounts,
} from "@/server/services/notifications";
import {
  byTag,
  createPost,
  deletePost,
  getPost,
  layeredOn,
  listPosts,
  setHorns,
  updatePost,
} from "@/server/services/posts";
import { searchEverything, searchPosts } from "@/server/services/search";
import { setBlocked } from "@/server/services/users";
import { file, ids, person, photo, riff } from "./helpers";

describe("メロイック", () => {
  test("合計は目盛りの和。何度変えても一人分で、0で取り消せる", () => {
    const author = person();
    const [a, b] = [person(), person()];
    const { id } = photo(author);
    setHorns(a, id, 5);
    setHorns(a, id, 11);
    expect(setHorns(b, id, 3)).toEqual({ total: 14, people: 2, mine: 3 });
    expect(setHorns(a, id, 0)).toEqual({ total: 3, people: 1, mine: 0 });
  });

  test("通知は一人につき1件にまとまり、取り消すと消える", () => {
    const author = person();
    const fan = person();
    const { id } = photo(author);
    for (const level of [1, 2, 3, 11]) setHorns(fan, id, level);
    const { items } = listNotifications(author.id);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ type: "horns", level: 11, unread: true });
    setHorns(fan, id, 0);
    expect(listNotifications(author.id).items).toEqual([]);
  });

  test("自分の投稿に返しても通知は来ない", () => {
    const author = person();
    setHorns(author, photo(author).id, 11);
    expect(unreadCounts(author.id).notifications).toBe(0);
  });
});

describe("リフの重ね録り", () => {
  test("下から順に積まれ、ずれは足し合わされる", () => {
    const [a, b, c] = [person(), person(), person()];
    const drums = riff(a, { part: "drums" });
    const bass = riff(b, { part: "bass", over: drums.id, offsetMs: 40 });
    const guitar = riff(c, { over: bass.id, offsetMs: 25 });
    const layers = getPost(guitar.id, a).riff?.layers ?? [];
    expect(layers.map((l) => [l.part, l.startMs])).toEqual([
      ["drums", 0],
      ["bass", 40],
      ["guitar", 65],
    ]);
    expect(getPost(drums.id, a).riff?.stackedBy).toBe(1);
    expect(ids(listPosts(a.id, layeredOn(drums.id)).items)).toEqual([bass.id]);
    expect(listNotifications(a.id).items[0].type).toBe("layer");
  });

  test("上の層が先に始まるときは、全体を後ろへずらす", () => {
    const base = riff(person());
    const early = riff(person(), { over: base.id, offsetMs: -120 });
    const starts = early.riff?.layers.map((l) => l.startMs);
    expect(starts).toEqual([120, 0]);
  });

  test(`${MAX_LAYERS}層を超えては積めず、写真の上にも積めない`, () => {
    let top = riff(person());
    for (let i = 1; i < MAX_LAYERS; i++) top = riff(person(), { over: top.id });
    expect(top.riff?.layers).toHaveLength(MAX_LAYERS);
    expect(() => riff(person(), { over: top.id })).toThrow("層まで");
    const picture = photo(person());
    expect(() => riff(person(), { over: picture.id })).toThrow("リフでは");
  });

  test("元が消えても、上の層は単独のリフとして残る", async () => {
    const author = person();
    const base = riff(author);
    const top = riff(person(), { over: base.id });
    await deletePost(author, base.id);
    expect(getPost(top.id, author).riff?.layers).toHaveLength(1);
  });

  test("ブロックした相手の層は鳴らない", () => {
    const me = person();
    const rude = person();
    const base = riff(rude);
    const top = riff(person(), { over: base.id });
    setBlocked(me, rude.username, true);
    const layers = getPost(top.id, me).riff?.layers ?? [];
    expect(layers.map((l) => l.postId)).toEqual([top.id]);
  });
});

describe("投稿", () => {
  test("他人がアップロードしたファイルは使えない", () => {
    const [a, b] = [person(), person()];
    const media = [{ id: file(a), alt: "" }];
    expect(() => photo(b, { media })).toThrow("見つかりません");
    expect(photo(a, { media }).media).toHaveLength(1);
  });

  test("音声を写真として、写真をリフとしては出せない", () => {
    const me = person();
    expect(() =>
      photo(me, { media: [{ id: file(me, "audio"), alt: "" }] }),
    ).toThrow("リフとして");
    const base = {
      genre: "slam",
      caption: "",
      media: [],
      trackTitle: "",
      trackArtist: "",
      bandIds: [],
      gigId: null,
      commentsOff: false,
    };
    expect(() =>
      createPost(me, {
        ...base,
        riff: {
          mediaId: file(me),
          part: "guitar",
          bpm: null,
          tuning: null,
          parentId: null,
          offsetMs: 0,
        },
      }),
    ).toThrow("音声ファイル");
  });

  test("本文を直すとタグも付け替わる", () => {
    const me = person();
    const { id } = photo(me, { caption: "#ひとつめ #のこる" });
    const tagged = (tag: string) => ids(listPosts(me.id, byTag(tag)).items);
    expect(tagged("ひとつめ")).toEqual([id]);
    const input = { genre: "slam", caption: "#のこる", commentsOff: false };
    expect(updatePost(me, id, input)).toMatchObject({
      genre: "slam",
      edited: true,
    });
    expect(tagged("ひとつめ")).toEqual([]);
    expect(tagged("のこる")).toEqual([id]);
    expect(() => updatePost(person(), id, input)).toThrow();
  });

  test("消せるのは本人だけ", async () => {
    const { id } = photo(person());
    const other = person();
    await expect(deletePost(other, id)).rejects.toThrow();
    expect(getPost(id, other).id).toBe(id);
  });
});

describe("コメントと名指し", () => {
  test("返信は1段にそろい、相手に一度だけ知らせる", () => {
    const author = person({ username: "post_author" });
    const fan = person({ username: "first_fan" });
    const other = person();
    const { id } = photo(author);
    const first = addComment(fan, id, { body: "最高", parentId: null });
    const reply = addComment(other, id, {
      body: "@first_fan わかる",
      parentId: first.id,
    });
    const nested = addComment(author, id, {
      body: "ありがとう",
      parentId: reply.id,
    });
    expect(nested.parentId).toBe(first.id);
    const types = listNotifications(fan.id).items.map((n) => n.type);
    expect(types).toEqual(["reply"]);
    expect(getPost(id, author).commentCount).toBe(3);
  });

  test("投稿した人は、つけられたコメントを消せる", () => {
    const author = person();
    const { id } = photo(author);
    const comment = addComment(person(), id, {
      body: "荒らし",
      parentId: null,
    });
    expect(() => deleteComment(person(), comment.id)).toThrow();
    deleteComment(author, comment.id);
    expect(getPost(id, author).commentCount).toBe(0);
  });

  test("コメントを閉じた投稿には書けない", () => {
    const { id } = photo(person(), { commentsOff: true });
    expect(() =>
      addComment(person(), id, { body: "あ", parentId: null }),
    ).toThrow("閉じています");
  });

  test("投稿を見られない人は、名指ししても通知されない", () => {
    const secret = person({ isPrivate: true });
    const outsider = person({ username: "outsider_1" });
    photo(secret, { caption: "@outsider_1 の悪口" });
    expect(listNotifications(outsider.id).items).toEqual([]);
    const open = photo(person(), { caption: "@outsider_1 来て" });
    expect(listNotifications(outsider.id).items[0]).toMatchObject({
      type: "mention",
      post: { id: open.id },
    });
  });

  test("通知を開くと未読がなくなる", () => {
    const me = person();
    addComment(person(), photo(me).id, { body: "いい", parentId: null });
    expect(unreadCounts(me.id).notifications).toBe(1);
    expect(markNotificationsRead(me.id).notifications).toBe(0);
    expect(listNotifications(me.id).items[0].unread).toBe(false);
  });
});

describe("検索", () => {
  test("本文、曲名、写真の説明から見つかり、記号は文字として扱う", () => {
    const me = person();
    const byCaption = photo(me, { caption: "音圧100%の夜" });
    const byTrack = photo(me, { trackTitle: "Obsidian Hinge" });
    const byAlt = photo(me, {
      media: [{ id: file(me), alt: "逆光のドラムセット" }],
    });
    const hit = (q: string) => ids(searchPosts(me, q).items);
    expect(hit("100%")).toEqual([byCaption.id]);
    expect(hit("obsidian")).toEqual([byTrack.id]);
    expect(hit("ドラムセット")).toEqual([byAlt.id]);
    expect(hit("1%0")).toEqual([]);
  });

  test("人は名前とユーザー名で、@や#をつけたままでも探せる", () => {
    const me = person();
    const target = person({ username: "kuro_hagane" });
    expect(ids(searchEverything(me, "@kuro").people)).toEqual([target.id]);
    photo(me, { caption: "#黒鋼の夜" });
    expect(searchEverything(me, "#黒鋼").tags).toEqual([
      { tag: "黒鋼の夜", count: 1 },
    ]);
  });
});
