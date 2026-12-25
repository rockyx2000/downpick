import { afterEach, describe, expect, test, vi } from "vitest";
import { api } from "@/server/api";
import { auth } from "@/server/auth";
import { openConversation, sendMessage } from "@/server/services/messages";
import {
  findUser,
  follow,
  getProfile,
  setBlocked,
} from "@/server/services/users";
import { db, person, tables } from "./helpers";

const origin = "http://localhost:3000";
const send = (cookie: string, body?: object): RequestInit => ({
  method: "POST",
  headers: {
    origin,
    host: "localhost:3000",
    "content-type": "application/json",
    cookie,
  },
  body: JSON.stringify(body ?? {}),
});

const postAuth = (path: string, body: object, cookie = "") =>
  auth.handler(new Request(`${origin}/api/auth${path}`, send(cookie, body)));

const form = (username: string) => ({
  name: "新入り",
  username,
  email: `${username}@test.invalid`,
  password: "correct-horse",
});

async function join(username: string): Promise<string> {
  const response = await postAuth("/sign-up/email", form(username));
  expect(response.status).toBe(200);
  return response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

describe("登録", () => {
  test("画面を通さなくても、名前とユーザー名の決まりは同じように効く", async () => {
    const good = form("newcomer_a");
    const { username: _, ...nameless } = good;
    for (const body of [
      nameless,
      { ...good, username: "Admin" },
      { ...good, username: "admin" },
      { ...good, name: "" },
      { ...good, name: " " },
      { ...good, name: "あ".repeat(41) },
      { ...good, image: "abcdefgh2345" },
      { ...good, displayUsername: "運営" },
      { ...good, role: "moderator" },
    ]) {
      const response = await postAuth("/sign-up/email", body);
      expect(response.status, JSON.stringify(body)).toBe(400);
    }
    expect(() => findUser("newcomer_a")).toThrow("見つかりません");

    await join("newcomer_a");
    expect(findUser("newcomer_a")).toMatchObject({
      name: "新入り",
      image: null,
      role: "member",
    });
  });

  test("Better Auth の口からは、名前やアイコンを書き換えられない", async () => {
    const cookie = await join("newcomer_b");
    const response = await postAuth(
      "/update-user",
      { name: "あ".repeat(1000), image: "abcdefgh2345" },
      cookie,
    );
    expect(response.status).toBe(404);
    expect(findUser("newcomer_b")).toMatchObject({
      name: "新入り",
      image: null,
    });
  });

  test("ユーザー名のない登録が残っていても、ブロックできる", () => {
    const me = person();
    const id = "GhostAccountWithoutUsername";
    db.insert(tables.user)
      .values({ id, name: "名無し", email: "ghost@test.invalid" })
      .run();
    const room = openConversation(me, { userIds: [id], title: null });
    // 画面には、ユーザー名の代わりにIDが出ている
    const [shown] = room.others;
    setBlocked(me, shown.username, true);
    expect(getProfile(me, shown.username).blocked).toBe(true);
    expect(() =>
      sendMessage({ ...me, id }, room.id, {
        body: "まだ届く?",
        mediaId: null,
        postId: null,
      }),
    ).toThrow("ブロック中");
  });
});

describe("つないだままの接続", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("ログアウトすると何も届かなくなり、次の合図で切れる", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const cookie = await join("listener");
    const response = await api.fetch(
      new Request(`${origin}/api/events`, { headers: { cookie } }),
    );
    const reader = response.body?.getReader();
    if (!reader) throw new Error("つながらない");
    const read = async () =>
      new TextDecoder().decode((await reader.read()).value);
    expect(await read()).toContain('"notifications":0');
    follow(person(), "listener");
    expect(await read()).toContain('"notifications":1');

    expect((await postAuth("/sign-out", {}, cookie)).status).toBe(200);
    follow(person(), "listener");
    const rest: string[] = [];
    const drained = (async () => {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        rest.push(new TextDecoder().decode(value));
      }
    })();
    await vi.advanceTimersByTimeAsync(25_000);
    await drained;
    expect(rest.join("")).not.toContain("data:");
  });
});
