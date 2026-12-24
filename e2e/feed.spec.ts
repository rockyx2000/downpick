import { expect, postPhoto, test } from "./fixtures";

test("メロイックは押すたびに1つ上がり、長押しで11まで届く", async ({
  join,
}) => {
  const author = await join();
  const fan = await join();
  const id = await postPhoto(author);
  await fan.page.goto(`/p/${id}`);
  const horns = fan.page.getByRole("button", { name: /^メロイックを返す/ });
  await expect(horns).toHaveAccessibleName(/いま0/);

  await horns.click();
  await horns.click();
  await expect(horns).toHaveAccessibleName(/いま2、全員の合計2/);

  await horns.hover();
  await fan.page.mouse.down();
  await expect(horns).toHaveAccessibleName(/いま11/);
  await fan.page.mouse.up();
  const meter = fan.page.getByRole("slider", { name: "メロイックの目盛り" });
  await expect(meter).toHaveAttribute("aria-valuenow", "11");

  await expect
    .poll(async () => {
      const seen = await fan.context.request.get(`/api/posts/${id}`);
      return (await seen.json()).horns;
    })
    .toEqual({ total: 11, people: 1, mine: 11 });
  await fan.page.reload();
  await expect(horns).toHaveAccessibleName(/いま11、全員の合計11/);

  await author.page.goto("/notifications");
  await expect(author.page.getByText("振り切れた")).toBeVisible();
});

test("フィードEQを0にした系統は消え、全部0なら案内が出る", async ({ join }) => {
  const { page } = await join({ viewport: { width: 1440, height: 900 } });
  await page.goto("/");
  await expect(page.getByRole("article").first()).toBeVisible();
  const eq = page.getByRole("region", { name: "フィードEQ" });
  const sliders = eq.getByRole("slider");
  await expect(sliders).toHaveCount(11);
  for (let i = 0; i < 11; i++) {
    await sliders.nth(i).focus();
    await page.keyboard.press("Home");
  }
  await expect(page.getByText("何も聞こえません")).toBeVisible();
  await sliders.first().focus();
  await page.keyboard.press("End");
  await expect(page.getByRole("article").first()).toBeVisible();
});

test("コメントし、返信し、消せる", async ({ join }) => {
  const author = await join({ name: "書いた人" });
  const reader = await join({ name: "読んだ人" });
  const id = await postPhoto(author);

  await reader.page.goto(`/p/${id}`);
  await reader.page.getByLabel("コメントを書く").fill("首がもげました");
  await reader.page.getByRole("button", { name: "コメントを送る" }).click();
  await expect(reader.page.getByText("首がもげました")).toBeVisible();
  await expect(reader.page.getByLabel("コメントを書く")).toHaveValue("");

  const { page } = author;
  await page.goto("/notifications");
  await expect(page.getByText("「首がもげました」")).toBeVisible();
  await page.getByRole("link", { name: "が投稿にコメントしました" }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${id}`));
  await page.getByRole("button", { name: "返信", exact: true }).click();
  await page.getByLabel("コメントを書く").fill("拾っておきます");
  await page.getByRole("button", { name: "コメントを送る" }).click();
  await expect(page.getByText("拾っておきます")).toBeVisible();

  await reader.page.reload();
  await expect(reader.page.getByText("拾っておきます")).toBeVisible();
});

test("保存した投稿は、自分のページの保存に並ぶ", async ({ join }) => {
  const author = await join();
  const { page, username } = await join();
  const id = await postPhoto(author, { caption: "あとで見る1枚" });
  await page.goto(`/p/${id}`);
  await page.getByRole("button", { name: "保存する" }).click();
  await expect(
    page.getByRole("button", { name: "保存をやめる" }),
  ).toBeVisible();
  await page.goto(`/u/${username}?tab=saved`);
  await expect(page.getByRole("link", { name: /あとで見る1枚/ })).toBeVisible();
});

test("投稿を編集し、削除できる。ほかの人には編集が出ない", async ({ join }) => {
  const author = await join();
  const other = await join();
  const id = await postPhoto(author, { caption: "直す前" });
  const { page } = author;
  await page.goto(`/p/${id}`);
  await page.getByRole("button", { name: "投稿の操作" }).click();
  await page.getByRole("menuitem", { name: "編集する" }).click();
  await page.getByRole("dialog").getByLabel("本文").fill("直したあと");
  await page.getByRole("button", { name: "変更を保存" }).click();
  await expect(page.getByText("直したあと")).toBeVisible();

  await other.page.goto(`/p/${id}`);
  await other.page.getByRole("button", { name: "投稿の操作" }).click();
  await expect(
    other.page.getByRole("menuitem", { name: "通報する" }),
  ).toBeVisible();
  await expect(
    other.page.getByRole("menuitem", { name: "編集する" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "投稿の操作" }).click();
  await page.getByRole("menuitem", { name: "削除する" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "削除する" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/u/${author.username}`));
  await other.page.reload();
  await expect(
    other.page.getByText("このページは見つかりません"),
  ).toBeVisible();
});
