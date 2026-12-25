import { and, eq, isNull, or, type SQL, sql } from "drizzle-orm";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import { db } from "../db";
import { blocks, follows, posts, user } from "../db/schema";

/** どちらかがブロックしていれば、互いに見えない。 */
export const notBlocked = (viewerId: string, person: AnySQLiteColumn): SQL =>
  sql`not exists (
    select 1 from ${blocks}
    where (${blocks.blockerId} = ${viewerId} and ${blocks.blockedId} = ${person})
       or (${blocks.blockerId} = ${person} and ${blocks.blockedId} = ${viewerId})
  )`;

/** その人の投稿やストーリーを見られるか。鍵アカウントは承認済みのフォロワーだけ。 */
export const canSeeAuthor = (viewerId: string, author: AnySQLiteColumn): SQL =>
  sql`(${author} = ${viewerId} or (
    ${notBlocked(viewerId, author)}
    and (
      exists (select 1 from ${user} where ${user.id} = ${author} and ${user.isPrivate} = 0)
      or exists (
        select 1 from ${follows}
        where ${follows.followerId} = ${viewerId}
          and ${follows.followeeId} = ${author}
          and ${follows.status} = 'accepted'
      )
    )
  ))`;

/**
 * 投稿を読むクエリは、必ずこの条件を通す。
 * 非表示にされた投稿は、書いた本人にだけ「非表示になっている」とわかる形で残る。
 */
export const visiblePost = (viewerId: string) =>
  and(
    or(isNull(posts.hiddenAt), eq(posts.authorId, viewerId)),
    canSeeAuthor(viewerId, posts.authorId),
  );

export const canSeePost = (viewerId: string, postId: string): boolean =>
  db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.id, postId), visiblePost(viewerId)))
    .get() !== undefined;

export function isBlockedBetween(a: string, b: string): boolean {
  return (
    db
      .select({ one: sql`1` })
      .from(blocks)
      .where(
        sql`(${blocks.blockerId} = ${a} and ${blocks.blockedId} = ${b})
         or (${blocks.blockerId} = ${b} and ${blocks.blockedId} = ${a})`,
      )
      .get() !== undefined
  );
}

export function followState(followerId: string, followeeId: string) {
  return (
    db
      .select({ status: follows.status })
      .from(follows)
      .where(
        and(
          eq(follows.followerId, followerId),
          eq(follows.followeeId, followeeId),
        ),
      )
      .get()?.status ?? "none"
  );
}

/** LIKE の特殊文字を文字どおりに扱う。 */
export const likePattern = (text: string, mode: "prefix" | "contains") => {
  const escaped = text.replace(/[\\%_]/g, (c) => `\\${c}`);
  return mode === "prefix" ? `${escaped}%` : `%${escaped}%`;
};
export const like = (column: AnySQLiteColumn | SQL, pattern: string): SQL =>
  sql`${column} like ${pattern} escape '\\'`;
