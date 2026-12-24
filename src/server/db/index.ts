import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

export const databasePath = (): string =>
  process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "downpick.db");

function open() {
  const file = databasePath();
  if (file !== ":memory:") {
    fs.mkdirSync(path.dirname(file), { recursive: true });
  }
  const client = new Database(file);
  client.pragma("journal_mode = WAL");
  client.pragma("synchronous = NORMAL");
  client.pragma("foreign_keys = ON");
  client.pragma("busy_timeout = 5000");
  return drizzle(client, { schema, casing: "snake_case" });
}

export type Db = ReturnType<typeof open>;

// 開発時の再読み込みで接続が増えないよう、プロセスに1つだけ持つ
const holder = globalThis as unknown as { downpickDb?: Db };
holder.downpickDb ??= open();
export const db: Db = holder.downpickDb;

export * as tables from "./schema";
