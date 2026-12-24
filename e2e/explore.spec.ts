import { expect, test } from "./fixtures";

test("日本語でもバンド名でも探せて、検索はURLに残る", async ({ join }) => {
  const { page } = await join();
  await page.goto("/explore");
  await expect(
    page.getByRole("heading", { name: "いま鳴っているジャンル" }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("ドゥーム");
  await expect(
    page.getByRole("link", { name: "Doom Metal", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\?q=/);
  await page.reload();
  await expect(page.getByRole("searchbox")).toHaveValue("ドゥーム");
  await page.getByRole("searchbox").fill("deafheaven");
  await page.getByRole("link", { name: /^Deafheaven/ }).click();
  await expect(page).toHaveURL("/bands/deafheaven");
});

test("系統図からジャンルへ、ジャンルから親子へたどれる", async ({ join }) => {
  const { page } = await join();
  await page.goto("/genres");
  await page.getByLabel("ジャンルかバンド名で探す").fill("djent");
  await page.getByRole("link", { name: "Djent", exact: true }).click();
  await expect(page).toHaveURL("/genres/djent");
  await expect(page.getByRole("heading", { name: "Djent" })).toBeVisible();
  await page.getByRole("button", { name: /好きなジャンルに/ }).click();
  await page.getByRole("link", { name: "Thall" }).first().click();
  await expect(page).toHaveURL("/genres/thall");
});

const pages = [
  "/",
  "/explore",
  "/explore?q=metal",
  "/riffs",
  "/gigs",
  "/gigs?when=past",
  "/genres",
  "/genres/symphonic-black-metal",
  "/bands/deafheaven",
  "/u/aki_eleven",
  "/u/aki_eleven?tab=vest",
  "/u/aki_eleven?tab=gigs",
  "/messages",
  "/notifications",
  "/new",
  "/new?type=riff",
  "/new?type=story",
  "/gigs/new",
  "/settings",
  "/nothing-here",
];

for (const [label, viewport] of [
  ["スマホ", { width: 360, height: 740 }],
  ["タブレット", { width: 820, height: 1100 }],
  ["PC", { width: 1440, height: 900 }],
] as const) {
  test(`${label}の幅で、どの画面も横にはみ出さない`, async ({ join }) => {
    test.setTimeout(60_000);
    const { page } = await join({ viewport });
    for (const path of pages) {
      await page.goto(path);
      await expect(page.locator("h1, h2").first()).toBeAttached();
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(extra, path).toBeLessThanOrEqual(0);
    }
  });
}
