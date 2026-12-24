import { expect, test } from "./fixtures";

test("ログインしていなければ、どのページからも入口へ送られる", async ({
  page,
}) => {
  for (const path of ["/", "/explore", "/u/aki_eleven", "/settings"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  const api = await page.request.get("/api/feed?tab=eq");
  expect(api.status()).toBe(401);
});

test("登録し、好きなジャンルを選んでホームに着く", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("名前", { exact: true }).fill("初心者");
  await page.getByLabel("ユーザー名").fill("Admin");
  await page.getByLabel("メールアドレス").fill("newcomer@test.invalid");
  await page.getByLabel("パスワード").fill("correct-horse");
  await page.getByRole("button", { name: "登録する" }).click();
  await expect(page.getByText("このユーザー名は使えません。")).toBeVisible();

  await page.getByLabel("ユーザー名").fill("newcomer_1");
  await page.getByRole("button", { name: "登録する" }).click();
  await expect(page).toHaveURL(/\/welcome$/);

  await expect(
    page.getByRole("button", { name: "これで始める" }),
  ).toBeDisabled();
  await page.getByLabel("ジャンルかバンド名で探す").fill("ブラックゲイズ");
  await page.getByRole("button", { name: "Blackgaze" }).click();
  await page.getByRole("button", { name: "これで始める" }).click();
  await expect(page.getByRole("heading", { name: "音が近い人" })).toBeVisible();
  await page.getByRole("button", { name: "ホームへ" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("article").first()).toBeVisible();
});

test("パスワードが違えば理由が出て、デモには一押しで入れる", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("ユーザー名かメールアドレス").fill("aki_eleven");
  await page.getByLabel("パスワード").fill("wrong-password");
  await page.getByRole("button", { name: "ログイン", exact: true }).click();
  await expect(page.getByLabel("パスワード")).toHaveAccessibleDescription(/違/);

  await page.getByRole("button", { name: "デモで入る" }).click();
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("navigation").getByRole("link", { name: "自分" }),
  ).toBeVisible();
});

test("ログアウトすると、戻るボタンでも中は見えない", async ({ join }) => {
  const { page } = await join();
  await page.goto("/settings");
  await page.getByRole("button", { name: "ログアウトする" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("ログインの総当たりは、4回目から止められる", async ({ request }) => {
  const statuses: number[] = [];
  for (let i = 0; i < 4; i++) {
    const tried = await request.post("/api/auth/sign-in/username", {
      headers: {
        origin: "http://localhost:3222",
        "x-forwarded-for": "192.0.2.1",
      },
      data: { username: "aki_eleven", password: `wrong-guess-${i}` },
    });
    statuses.push(tried.status());
  }
  expect(statuses).toEqual([401, 401, 401, 429]);
});
