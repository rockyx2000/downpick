import { expect, test } from "./fixtures";

test("メッセージは相手の画面にその場で届き、未読の印がつく", async ({
  join,
}) => {
  const a = await join({ name: "送る人" });
  const b = await join({ name: "受ける人" });
  await b.page.goto("/genres");
  await a.page.goto(`/u/${b.username}`);
  await a.page.getByRole("button", { name: "メッセージ" }).click();
  await expect(a.page).toHaveURL(/\/messages\/.+/);
  await a.page
    .getByRole("textbox", { name: "メッセージ" })
    .fill("金曜、空いてますか");
  await a.page.keyboard.press("Enter");
  await expect(
    a.page.getByRole("listitem").getByText("金曜、空いてますか").first(),
  ).toBeVisible();

  const inbox = b.page.getByRole("link", { name: "メッセージ、未読1件" });
  await inbox.click();
  await b.page.getByRole("link", { name: /送る人/ }).click();
  await expect(
    b.page.getByRole("log").getByText("金曜、空いてますか"),
  ).toBeVisible();
  await expect(inbox).toHaveCount(0);

  // 二人とも部屋を開いたまま。読み直さずに届く
  await b.page.getByRole("textbox", { name: "メッセージ" }).fill("空けました");
  await b.page.getByRole("button", { name: "送る" }).click();
  await expect(a.page.getByRole("log").getByText("空けました")).toBeVisible();
});

test("何人か選ぶとグループになり、抜けられる", async ({ join }) => {
  const a = await join();
  await a.page.goto("/messages");
  await a.page.getByRole("button", { name: "新しいメッセージ" }).click();
  const dialog = a.page.getByRole("dialog");
  for (const name of ["yui_afterglow", "patch_sachiko"]) {
    await dialog.getByLabel("名前かユーザー名で探す").fill(name);
    await dialog.getByRole("button", { name: new RegExp(`@${name}`) }).click();
  }
  await dialog.getByLabel("グループ名").fill("遠征の相談");
  await dialog.getByRole("button", { name: "グループをつくる" }).click();
  await expect(
    a.page.getByRole("heading", { name: "遠征の相談" }),
  ).toBeVisible();
  await expect(a.page.getByText("3人")).toBeVisible();

  await a.page.getByRole("button", { name: "グループの操作" }).click();
  await a.page.getByRole("menuitem", { name: "グループを抜ける" }).click();
  await a.page.getByRole("button", { name: "抜ける", exact: true }).click();
  await expect(a.page).toHaveURL(/\/messages$/);
  await expect(a.page.getByRole("link", { name: /遠征の相談/ })).toHaveCount(0);
});

test("投稿をメッセージで送れる", async ({ join }) => {
  const a = await join();
  const b = await join({ name: "送り先の人" });
  await a.context.request.post("/api/conversations", {
    headers: { origin: "http://localhost:3222" },
    data: { userIds: [await idOf(b)], title: null },
  });
  await a.page.goto("/");
  const first = a.page.getByRole("article").first();
  await first.getByRole("button", { name: "共有する" }).click();
  await a.page.getByRole("button", { name: "送る", exact: true }).click();
  await expect(a.page.getByText("送りました")).toBeVisible();
  await b.page.goto("/messages");
  await expect(b.page.getByText("投稿を送りました")).toBeVisible();
});

test("タブを離れていた間に届いたメッセージも、戻ると出ている", async ({
  join,
}) => {
  const a = await join({ name: "送る人" });
  const b = await join({ name: "離れる人" });
  await b.page.goto(`/u/${a.username}`);
  await b.page.getByRole("button", { name: "メッセージ" }).click();
  await expect(b.page).toHaveURL(/\/messages\/.+/);
  await expect(b.page.getByText("最初のひとことをどうぞ")).toBeVisible();
  const room = b.page.url().split("/").at(-1);

  const setVisibility = (state: "hidden" | "visible") =>
    b.page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", {
        value,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  await setVisibility("hidden");
  const sent = await a.context.request.post(
    `/api/conversations/${room}/messages`,
    {
      headers: { origin: "http://localhost:3222" },
      data: { body: "いま転換中です", mediaId: null, postId: null },
    },
  );
  expect(sent.ok(), await sent.text()).toBe(true);
  const log = b.page.getByRole("log");
  await b.page.waitForTimeout(400);
  await expect(log.getByText("いま転換中です")).toHaveCount(0);

  await setVisibility("visible");
  await expect(log.getByText("いま転換中です")).toBeVisible();
});

async function idOf(person: {
  context: import("@playwright/test").BrowserContext;
  username: string;
}): Promise<string> {
  const seen = await person.context.request.get(
    `/api/people/${person.username}`,
  );
  return (await seen.json()).id;
}
