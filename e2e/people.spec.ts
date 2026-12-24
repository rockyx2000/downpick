import { expect, postPhoto, test } from "./fixtures";

test("鍵アカウントは、申請が通ってから見える", async ({ join }) => {
  const owner = await join({ name: "鍵の人" });
  const fan = await join({ name: "申請する人" });
  await postPhoto(owner, { caption: "内緒のリハ" });

  await owner.page.goto("/settings");
  await owner.page.getByRole("switch", { name: "鍵アカウントにする" }).click();
  await owner.page.getByRole("button", { name: "プロフィールを保存" }).click();
  await expect(
    owner.page.getByText("プロフィールを保存しました。"),
  ).toBeVisible();

  await fan.page.goto(`/u/${owner.username}`);
  await expect(fan.page.getByText("このアカウントは非公開です")).toBeVisible();
  await fan.page.getByRole("button", { name: "鍵の人をフォローする" }).click();
  await expect(
    fan.page.getByRole("button", { name: "鍵の人を申請中" }),
  ).toBeVisible();

  await owner.page.goto("/notifications");
  await owner.page.getByRole("button", { name: "承認する" }).click();
  await expect(owner.page.getByText("承認しました")).toBeVisible();

  await fan.page.reload();
  await expect(
    fan.page.getByRole("link", { name: /内緒のリハ/ }),
  ).toBeVisible();
});

test("ブロックすると、相手からはページごと消える", async ({ join }) => {
  const me = await join();
  const rude = await join({ name: "荒い人" });
  await me.page.goto(`/u/${rude.username}`);
  await me.page.getByRole("button", { name: "荒い人への操作" }).click();
  await me.page.getByRole("menuitem", { name: "ブロックする" }).click();
  await me.page
    .getByRole("alertdialog")
    .getByRole("button", { name: "ブロックする" })
    .click();
  await expect(me.page.getByText("ブロック中です")).toBeVisible();

  await rude.page.goto(`/u/${me.username}`);
  await expect(rude.page.getByText("このページは見つかりません")).toBeVisible();

  await me.page.goto("/settings");
  await me.page.getByRole("button", { name: "解除する" }).click();
  await expect(
    me.page.getByText("ブロックしている人はいません。"),
  ).toBeVisible();
});

test("名前とジャンルを直すと、自分のページに出る", async ({ join }) => {
  const { page, username } = await join({ genres: ["slam", "doom-metal"] });
  await page.goto("/settings");
  await page.getByLabel("名前").fill("改名した人");
  await page.getByRole("button", { name: "プロフィールを保存" }).click();
  await expect(page.getByText("プロフィールを保存しました。")).toBeVisible();

  const grip = page.getByRole("button", { name: /Doom Metalを動かす/ });
  await grip.focus();
  await page.keyboard.press("ArrowUp");
  await page.getByRole("button", { name: "ジャンルを保存" }).click();
  await expect(page.getByText("好きなジャンルを保存しました。")).toBeVisible();

  await page.goto(`/u/${username}`);
  await expect(page.getByRole("heading", { name: "改名した人" })).toBeVisible();
  const lineup = page.getByRole("region", { name: "好きなジャンル" });
  await expect(lineup.getByRole("link").first()).toHaveText("Doom Metal");
});

test("配色の選択は、読み直しても残る", async ({ join }) => {
  const { page } = await join({ colorScheme: "light" });
  await page.goto("/settings");
  const ground = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await ground();
  await page.getByRole("button", { name: /ガンメタル/ }).click();
  expect(await ground()).not.toBe(light);
  await page.reload();
  expect(await ground()).not.toBe(light);
  await page.getByRole("button", { name: "端末に合わせる" }).click();
  expect(await ground()).toBe(light);
});

test("通報すると運営に届き、非表示と復帰ができる", async ({ join, demo }) => {
  const author = await join({ name: "宣伝の人" });
  const reader = await join({ name: "気づいた人" });
  const id = await postPhoto(author, { caption: "まったく関係ない宣伝です" });
  await reader.page.goto(`/p/${id}`);
  await reader.page.getByRole("button", { name: "投稿の操作" }).click();
  await reader.page.getByRole("menuitem", { name: "通報する" }).click();
  const dialog = reader.page.getByRole("dialog");
  await dialog.getByText("メタルと無関係").click();
  await dialog.getByRole("button", { name: "通報する" }).click();
  await expect(reader.page.getByText("通報しました。")).toBeVisible();
  await reader.page.goto("/moderation");
  await expect(
    reader.page.getByText("このページは見つかりません"),
  ).toBeVisible();

  const { page } = await demo("downpick_crew");
  await page.goto("/moderation");
  const report = page.getByRole("article").filter({ hasText: "宣伝の人" });
  await report.getByRole("button", { name: "非表示にする" }).click();
  await expect(report).toHaveCount(0);
  await reader.page.goto(`/p/${id}`);
  await expect(
    reader.page.getByText("このページは見つかりません"),
  ).toBeVisible();
  await author.page.goto(`/p/${id}`);
  await expect(author.page.getByText("運営がこの投稿を非表示に")).toBeVisible();

  await page.goto("/moderation?state=resolved");
  await report.getByRole("button", { name: "元に戻す" }).click();
  await expect(page.getByText("投稿を元に戻しました。")).toBeVisible();
  await reader.page.reload();
  await expect(reader.page.getByText("まったく関係ない宣伝です")).toBeVisible();
});
