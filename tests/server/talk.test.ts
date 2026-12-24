import { describe, expect, test } from "vitest";
import {
  getConversation,
  leaveConversation,
  listConversations,
  listMessages,
  markConversationRead,
  openConversation,
  sendMessage,
} from "@/server/services/messages";
import { unreadCounts } from "@/server/services/notifications";
import { setBlocked } from "@/server/services/users";
import { ids, person, photo } from "./helpers";

const say = (body: string) => ({ body, mediaId: null, postId: null });
const direct = (a: ReturnType<typeof person>, b: ReturnType<typeof person>) =>
  openConversation(a, { userIds: [b.id], title: null });

describe("メッセージ", () => {
  test("同じ相手との部屋は、どちらから開いても1つ", () => {
    const [a, b] = [person(), person()];
    expect(direct(a, b).id).toBe(direct(b, a).id);
    expect(() => openConversation(a, { userIds: [a.id], title: null })).toThrow(
      "相手を選んで",
    );
  });

  test("未読は部屋の数で数え、読むと消える", () => {
    const [a, b, c] = [person(), person(), person()];
    const room = direct(a, b);
    for (const text of ["一", "二", "三"]) sendMessage(a, room.id, say(text));
    sendMessage(c, direct(c, b).id, say("別の部屋"));
    expect(unreadCounts(b.id).messages).toBe(2);
    expect(getConversation(b, room.id).unread).toBe(3);
    expect(unreadCounts(a.id).messages).toBe(0);
    expect(markConversationRead(b, room.id).messages).toBe(1);
  });

  test("新しく話した部屋が上に来て、続きは重ならずに読める", () => {
    const [a, b, c] = [person(), person(), person()];
    const first = direct(a, b);
    const second = direct(a, c);
    sendMessage(a, second.id, say("先"));
    for (let i = 0; i < 7; i++) sendMessage(b, first.id, say(`${i}`));
    expect(listConversations(a)[0].id).toBe(first.id);
    const page = listMessages(a, first.id, undefined, 4);
    const rest = listMessages(a, first.id, page.nextCursor ?? undefined, 4);
    const all = [...page.items, ...rest.items].map((m) => m.body);
    expect(new Set(all).size).toBe(7);
    expect(rest.nextCursor).toBeNull();
  });

  test("入っていない部屋は読めも書けもしない", () => {
    const [a, b, outsider] = [person(), person(), person()];
    const room = direct(a, b);
    expect(() => listMessages(outsider, room.id)).toThrow("見つかりません");
    expect(() => sendMessage(outsider, room.id, say("侵入"))).toThrow(
      "見つかりません",
    );
  });

  test("ブロックすると、どちらからも送れない", () => {
    const [a, b] = [person(), person()];
    const room = direct(a, b);
    setBlocked(a, b.username, true);
    expect(() => sendMessage(a, room.id, say("あ"))).toThrow("ブロック中");
    expect(() => sendMessage(b, room.id, say("あ"))).toThrow("ブロック中");
    expect(() => direct(b, a)).toThrow("ブロック中");
  });

  test("鍵アカウントの投稿を送っても、見られない人には中身が出ない", () => {
    const owner = person({ isPrivate: true });
    const friend = person();
    const room = direct(owner, friend);
    const post = photo(owner);
    sendMessage(owner, room.id, { body: "", mediaId: null, postId: post.id });
    expect(listMessages(owner, room.id).items[0].post?.id).toBe(post.id);
    expect(listMessages(friend, room.id).items[0].post).toBeNull();
  });

  test("グループは抜けられ、抜けたら読めない", () => {
    const [a, b, c] = [person(), person(), person()];
    const room = openConversation(a, {
      userIds: [b.id, c.id],
      title: "遠征組",
    });
    expect(room.isGroup).toBe(true);
    leaveConversation(b, room.id);
    expect(() => getConversation(b, room.id)).toThrow("見つかりません");
    expect(ids(getConversation(a, room.id).others)).toEqual([c.id]);
    expect(() => leaveConversation(a, direct(a, b).id)).toThrow("抜けられ");
  });
});
