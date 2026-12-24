import { expect, test } from "./fixtures";

// 本物のマイクの代わりに、Chrome が出す一定間隔のビープ音を録る
test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  },
});

test("リフを録って投稿し、別の人がその上に重ねる", async ({ join }) => {
  test.setTimeout(60_000);
  const drummer = await join({ permissions: ["microphone"] });
  const { page } = drummer;
  await page.goto("/new?type=riff");
  await page.getByLabel("BPM").fill("240");
  await page.getByRole("button", { name: /録音する/ }).click();
  await page.getByRole("button", { name: "録り始める" }).click();
  await expect(page.getByRole("button", { name: "止める" })).toBeVisible();
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "止める" }).click();
  await page.getByRole("button", { name: "ジャンルを選ぶ" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Djent" }).click();
  await page.getByRole("button", { name: "投稿する" }).last().click();
  await expect(page).toHaveURL(/\/p\/.+/);
  const base = page.url().split("/").at(-1);
  await drummer.context.close();

  const guitarist = await join({ permissions: ["microphone"] });
  await guitarist.page.goto(`/new?over=${base}`);
  await guitarist.page.getByRole("button", { name: /録音する/ }).click();
  await guitarist.page.getByRole("button", { name: "録り始める" }).click();
  // 元のリフが終わると、止めなくても録音が閉じる
  await expect(
    guitarist.page.getByRole("button", { name: "聴いてみる" }),
  ).toBeVisible({ timeout: 20_000 });
  await guitarist.page.getByRole("button", { name: "重ねて投稿する" }).click();
  await expect(guitarist.page).toHaveURL(/\/p\/.+/);
  await expect(guitarist.page.getByText("2人で重ねたリフ")).toBeVisible();
  await guitarist.page
    .getByRole("button", { name: "リフを再生", exact: true })
    .click();
  await expect(
    guitarist.page.getByRole("button", { name: "止める" }),
  ).toBeVisible();
});
