import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const port = 3222;
const baseURL = `http://localhost:${port}`;

/** 手もとのデモや自分の投稿を汚さないよう、DBもアップロードも専用の場所に作る。 */
const env = {
  DATABASE_PATH: "data/e2e/downpick.db",
  UPLOAD_DIR: "data/e2e/uploads",
  BETTER_AUTH_SECRET: randomBytes(32).toString("base64url"),
  DEMO_PASSWORD: "e2e-only-password",
};

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    channel: "chrome",
    baseURL,
    locale: "ja-JP",
    timezoneId: "Asia/Tokyo",
    actionTimeout: 8_000,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run build && npm run setup -- --reset && npm run start -- -p ${port}`,
    url: `${baseURL}/login`,
    timeout: 120_000,
    env,
  },
});
