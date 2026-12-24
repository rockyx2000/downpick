import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // better-sqlite3 はネイティブ拡張。スレッドではなくプロセスで分け、DBはファイルごとに空のメモリ上へ作る
    pool: "forks",
    env: {
      DATABASE_PATH: ":memory:",
      BETTER_AUTH_SECRET: "test-only-secret-test-only-secret",
    },
  },
});
