import path from "node:path";
import { notInArray, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { GENRES } from "@/domain/genres";
import { db } from "./index";
import { genres } from "./schema";

/** マイグレーションを当て、ジャンル台帳をコード側の定義に合わせる。何度実行しても同じ結果になる。 */
export function migrateDatabase(): void {
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  db.insert(genres)
    .values(GENRES.map(({ slug, family }) => ({ slug, family })))
    .onConflictDoUpdate({
      target: genres.slug,
      set: { family: sql`excluded.family` },
    })
    .run();
  // コードから消したジャンルが台帳に残っていたら止める。投稿の付け替えは移行SQLで明示する
  const stale = db
    .select({ slug: genres.slug })
    .from(genres)
    .where(
      notInArray(
        genres.slug,
        GENRES.map((g) => g.slug),
      ),
    )
    .all();
  if (stale.length > 0) {
    throw new Error(
      `台帳にあってコードにないジャンルがあります: ${stale.map((s) => s.slug).join(", ")}`,
    );
  }
}
