import { and, count, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import type {
  FollowState,
  MediaView,
  NotificationView,
  Page,
  UnreadCounts,
} from "@/domain/types";
import { db } from "../db";
import {
  comments,
  conversationMembers,
  follows,
  messages,
  notifications,
  posts,
} from "../db/schema";
import { publish } from "../events";
import {
  canSeePost,
  isBlockedBetween,
  notBlocked,
  visiblePost,
} from "./access";
import { postCovers } from "./covers";
import { decodeTimeCursor, toPage } from "./cursor";
import { requireRef, userRefs } from "./refs";

type NewNotification = {
  userId: string;
  actorId: string;
  type: NotificationView["type"];
  postId?: string;
  commentId?: string;
  level?: number;
};

/** 相手に見えない投稿のことは知らせない。投稿があることも伝わってしまうため。(ADR 0038) */
export function notify(input: NewNotification): void {
  if (input.userId === input.actorId) return;
  if (isBlockedBetween(input.userId, input.actorId)) return;
  if (input.postId && !canSeePost(input.userId, input.postId)) return;
  const insert = db.insert(notifications).values(input);
  if (input.type === "horns") {
    insert
      .onConflictDoUpdate({
        target: [
          notifications.userId,
          notifications.actorId,
          notifications.postId,
        ],
        targetWhere: sql`type = 'horns'`,
        set: { level: input.level },
      })
      .run();
  } else {
    insert.run();
  }
  publish(input.userId, { type: "unread", counts: unreadCounts(input.userId) });
}

export function withdraw(
  input: Pick<NewNotification, "userId" | "actorId" | "type" | "postId">,
): void {
  db.delete(notifications)
    .where(
      and(
        eq(notifications.userId, input.userId),
        eq(notifications.actorId, input.actorId),
        eq(notifications.type, input.type),
        input.postId ? eq(notifications.postId, input.postId) : undefined,
      ),
    )
    .run();
}

/**
 * 届いたあとで見えなくなった投稿や、非表示になったコメントの通知は出さない。
 * 鍵がかかる、フォローが切れる、運営が隠す、のどれでも起こる。(ADR 0038)
 */
const readable = (userId: string) =>
  and(
    eq(notifications.userId, userId),
    notBlocked(userId, notifications.actorId),
    sql`(${notifications.postId} is null or exists (
      select 1 from ${posts}
      where ${posts.id} = ${notifications.postId} and ${visiblePost(userId)}
    ))`,
    sql`(${notifications.commentId} is null or exists (
      select 1 from ${comments}
      where ${comments.id} = ${notifications.commentId} and ${comments.hiddenAt} is null
    ))`,
  );

export function unreadCounts(userId: string): UnreadCounts {
  const unread = db
    .select({ n: count() })
    .from(notifications)
    .where(and(readable(userId), isNull(notifications.readAt)))
    .get();
  // 未読メッセージは件数ではなく「未読のある部屋の数」。数字を煽らない
  const rooms = db
    .select({ n: sql<number>`count(distinct ${messages.conversationId})` })
    .from(messages)
    .innerJoin(
      conversationMembers,
      and(
        eq(conversationMembers.conversationId, messages.conversationId),
        eq(conversationMembers.userId, userId),
      ),
    )
    .where(
      and(
        ne(messages.senderId, userId),
        sql`${messages.createdAt} > coalesce(${conversationMembers.lastReadAt}, 0)`,
      ),
    )
    .get();
  return { notifications: unread?.n ?? 0, messages: rooms?.n ?? 0 };
}

export function listNotifications(
  userId: string,
  cursor?: string,
  limit = 30,
): Page<NotificationView> {
  const after = decodeTimeCursor(cursor);
  const { rows, nextCursor } = toPage(
    db
      .select()
      .from(notifications)
      .where(
        and(
          readable(userId),
          after
            ? sql`(${notifications.createdAt}, ${notifications.id}) < (${after.at.getTime()}, ${after.id})`
            : undefined,
        ),
      )
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(limit + 1)
      .all(),
    limit,
  );
  const actors = userRefs(rows.map((r) => r.actorId));
  const postIds = rows.flatMap((r) => r.postId ?? []);
  const postRows = new Map(
    postIds.length === 0
      ? []
      : db
          .select({ id: posts.id, genre: posts.genre, kind: posts.kind })
          .from(posts)
          .where(inArray(posts.id, postIds))
          .all()
          .map((p) => [p.id, p]),
  );
  const covers: Map<string, MediaView> = postCovers(postIds);
  const commentIds = rows.flatMap((r) => r.commentId ?? []);
  const bodies = new Map(
    commentIds.length === 0
      ? []
      : db
          .select({ id: comments.id, body: comments.body })
          .from(comments)
          .where(inArray(comments.id, commentIds))
          .all()
          .map((c) => [c.id, c.body]),
  );
  const actorIds = [...actors.keys()];
  const following = new Map<string, FollowState>(
    actorIds.length === 0
      ? []
      : db
          .select({ id: follows.followeeId, status: follows.status })
          .from(follows)
          .where(
            and(
              eq(follows.followerId, userId),
              inArray(follows.followeeId, actorIds),
            ),
          )
          .all()
          .map((f) => [f.id, f.status]),
  );
  return {
    nextCursor,
    items: rows.map((r) => {
      const post = r.postId ? postRows.get(r.postId) : undefined;
      return {
        id: r.id,
        type: r.type,
        actor: requireRef(actors, r.actorId),
        level: r.level,
        comment: r.commentId ? (bodies.get(r.commentId) ?? null) : null,
        post: post ? { ...post, cover: covers.get(post.id) ?? null } : null,
        follow: following.get(r.actorId) ?? "none",
        createdAt: r.createdAt.toISOString(),
        unread: r.readAt === null,
      };
    }),
  };
}

export function markNotificationsRead(userId: string): UnreadCounts {
  db.update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
    .run();
  const counts = unreadCounts(userId);
  publish(userId, { type: "unread", counts });
  return counts;
}
