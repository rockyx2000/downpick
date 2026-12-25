import { expect, test } from "./fixtures";

const photos = ["seed/photos/stage_gold.webp", "seed/photos/stage_blue.webp"];

test("写真を選び、並べ替え、ジャンルをつけて投稿する", async ({ join }) => {
  const { page } = await join();
  await page.goto("/new");
  await page.getByLabel("写真や動画を選ぶ").setInputFiles(photos);
  const submit = page.getByRole("button", { name: "投稿する" }).last();
  await submit.click();
  await expect(page.getByText("ジャンルを選んでください。")).toBeVisible();

  await page.getByRole("button", { name: "ジャンルを選ぶ" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("ジャンルかバンド名で探す").fill("vildhjarta");
  await dialog.getByRole("button", { name: "Thall" }).click();
  await page.getByLabel("本文").fill("ただ、メタルです。 #動作確認");
  await submit.click();

  await expect(page).toHaveURL(/\/p\/.+/);
  await expect(page.getByRole("link", { name: "Thall" })).toBeVisible();
  await page.getByRole("link", { name: "#動作確認" }).click();
  await expect(page).toHaveURL(/\/tags\//);
  await expect(
    page.getByRole("link", { name: /ただ、メタルです/ }),
  ).toBeVisible();
});

test("ストーリーを出すと、見た人とメロイックが届く", async ({ join }) => {
  const author = await join({ name: "語る人" });
  const fan = await join({ name: "見る人" });
  await author.page.goto("/new?type=story");
  await author.page.getByLabel("写真や動画を選ぶ").setInputFiles(photos[0]);
  await author.page.getByRole("button", { name: "ジャンルを選ぶ" }).click();
  await author.page
    .getByRole("dialog")
    .getByRole("button", { name: "Grindcore" })
    .first()
    .click();
  await author.page.getByLabel("ひとこと").fill("2バス、届いた");
  await author.page.getByRole("button", { name: "ストーリーに出す" }).click();
  await expect(author.page).toHaveURL("/");

  const { page } = fan;
  await page.goto(`/u/${author.username}`);
  await page.getByRole("button", { name: "語る人をフォローする" }).click();
  await expect(
    page.getByRole("button", { name: "語る人をフォロー中" }),
  ).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: "語る人のストーリー" }).click();
  await expect(page.getByText("2バス、届いた")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "進める" })).toBeVisible();
  const meter = page.getByRole("slider", { name: "メロイックの目盛り" });
  await meter.focus();
  await page.keyboard.press("End");
  await expect(meter).toHaveAttribute("aria-valuetext", "11、振り切れた");
  await expect(page.getByText("振り切れた")).toBeVisible();
  await page.getByRole("button", { name: "閉じる" }).click();
  await expect(page).toHaveURL("/");

  await author.page.goto(`/stories/${author.username}`);
  await author.page.getByRole("button", { name: "1人が見ました" }).click();
  await expect(
    author.page.getByRole("dialog").getByText("見る人"),
  ).toBeVisible();
});

test("ライブを登録し、行くと決めると、予定に入る", async ({ join }) => {
  const { page, username } = await join();
  await page.goto("/gigs/new");
  await page.getByLabel("タイトル").fill("大晦日の床抜き");
  await page.getByLabel("出演バンド").fill("Deafheaven");
  await page.getByRole("option", { name: /Deafheaven/ }).click();
  await page.getByLabel("日付").fill("2030-12-31");
  await page.getByLabel("開演").fill("22:30");
  await page.getByLabel("会場").fill("地下室11");
  await page.getByLabel("地域").fill("東京");
  await page.getByRole("button", { name: "ライブを登録する" }).click();
  await expect(page).toHaveURL(/\/gigs\/(?!new)/);
  await expect(
    page.getByRole("heading", { name: "大晦日の床抜き" }),
  ).toBeVisible();
  await expect(page.getByText(/22:30/).first()).toBeVisible();
  await page.getByRole("button", { name: "行く", exact: true }).click();
  await expect(page.getByText("1人が行く")).toBeVisible();
  await page.goto(`/u/${username}?tab=gigs`);
  await expect(
    page.getByRole("link", { name: /大晦日の床抜き/ }),
  ).toBeVisible();
});

test("好きなものをGジャンに縫いつける", async ({ join }) => {
  const { page, username } = await join({ genres: ["doom-metal"] });
  await page.goto(`/u/${username}?tab=vest`);
  await page.getByRole("button", { name: /縫/ }).first().click();
  await page
    .getByRole("button", { name: /Doom Metal/ })
    .last()
    .click();
  await page.getByRole("button", { name: "保存する" }).click();
  await page.reload();
  await expect(
    page.getByRole("link", { name: /Doom Metal/ }).last(),
  ).toBeVisible();
});

test("検索の結果が届くまで、バンドの新規登録には進めない", async ({ join }) => {
  const { page } = await join();
  let answer = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route(/\/api\/bands\?/, async (route) => {
    await answered;
    await route.continue();
  });
  await page.goto("/gigs/new");
  const input = page.getByLabel("出演バンド");
  const register = page.getByRole("option", { name: /を登録する/ });
  const dialog = page.getByRole("dialog", { name: /のジャンル/ });

  await input.fill("Deafheaven");
  await expect(register).toBeDisabled();
  await input.press("Enter");
  await register.click({ force: true });
  await expect(dialog).toBeHidden();
  await expect(input).toHaveValue("Deafheaven");

  // すでにあるバンドなら、登録の行は消えて、そのバンドを選べる
  answer();
  await expect(page.getByRole("option", { name: /Deafheaven/ })).toBeEnabled();
  await expect(register).toBeHidden();
  await input.press("Enter");
  await expect(
    page.getByRole("button", { name: "Deafheavenを外す" }),
  ).toBeVisible();

  // 台帳になければ、これまでどおり登録に進める
  await input.fill("まだ台帳にないバンド");
  await expect(register).toBeEnabled();
  await input.press("Enter");
  await expect(dialog).toBeVisible();
});
