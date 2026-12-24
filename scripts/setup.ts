/**
 * 初回の準備。何度実行しても壊れない。
 *   npm run setup            秘密鍵を作り、DBを最新にし、空ならデモを入れる
 *   npm run setup -- --reset 自分で作った登録や投稿も含めて全部消し、デモを入れ直す
 *   npm run setup -- --empty デモを入れずに始める
 */
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const args = new Set(process.argv.slice(2));
const envFile = path.join(process.cwd(), ".env.local");

function ensureEnv(): void {
  const current = fs.existsSync(envFile)
    ? fs.readFileSync(envFile, "utf8")
    : "";
  const lines: string[] = [];
  const need = (key: string, value: () => string, note: string) => {
    if (new RegExp(`^${key}=`, "m").test(current)) return;
    lines.push(`# ${note}`, `${key}=${value()}`);
  };
  need(
    "BETTER_AUTH_SECRET",
    () => randomBytes(32).toString("base64url"),
    "ログインの署名に使う鍵。人に見せない",
  );
  need(
    "DEMO_PASSWORD",
    () => randomBytes(12).toString("base64url"),
    "デモの住人の共通パスワード。消すとデモの一発ログインも消える",
  );
  if (lines.length === 0) return;
  const separator = current && !current.endsWith("\n") ? "\n" : "";
  fs.writeFileSync(envFile, `${current}${separator}${lines.join("\n")}\n`, {
    mode: 0o600,
  });
  console.log("✓ .env.local に鍵を用意しました");
}

async function main() {
  ensureEnv();
  process.loadEnvFile(envFile);

  // 環境変数を読んだあとでDBを開きたいので、読み込みはここから先で行う
  const { sql } = await import("drizzle-orm");
  const { migrateDatabase } = await import("@/server/db/migrate");
  const { db, tables } = await import("@/server/db");
  const { uploadRoot } = await import("@/server/services/media");
  migrateDatabase();

  if (args.has("--reset")) {
    // ファイルごと消すと、動いている開発サーバーが消えたDBを掴んだままになる。中身だけを空にする
    const names = db.all<{ name: string }>(
      sql`select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and name not like '__drizzle%'`,
    );
    db.run(sql`pragma foreign_keys = off`);
    db.transaction((tx) => {
      for (const { name } of names) {
        tx.run(sql`delete from ${sql.identifier(name)}`);
      }
    });
    db.run(sql`pragma foreign_keys = on`);
    fs.rmSync(uploadRoot(), { recursive: true, force: true });
    migrateDatabase();
    console.log("✓ 登録、投稿、アップロードをすべて消しました");
  }
  console.log("✓ データベースを最新にしました");

  const hasPeople = db.select().from(tables.user).limit(1).get();
  if (args.has("--empty") || hasPeople) {
    console.log("✓ 準備ができました。npm run dev で起動してください");
    return;
  }
  const { seed } = await import("../seed/run");
  const started = performance.now();
  await seed(process.env.DEMO_PASSWORD ?? "");
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.log(`✓ デモの住人と投稿を入れました(${seconds}秒)`);
  console.log("  npm run dev で起動し、「デモで入る」を押してください");
}

await main();
