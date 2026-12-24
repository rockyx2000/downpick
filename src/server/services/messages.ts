import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type {
  ConversationView,
  MessageView,
  Page,
  Viewer,
} from "@/domain/types";
import { db } from "../db";
import {
  conversationMembers,
  conversations,
  media,
  messages,
  posts,
  user,
} from "../db/schema";
import { badRequest, forbidden, notFound } from "../errors";
import { publish } from "../events";
import { isBlockedBetween, visiblePost } from "./access";
import { postCovers } from "./covers";
import { decodeTimeCursor, toPage } from "./cursor";
import { unreadCounts } from "./notifications";
import { groupBy, mediaViews, requireRef, userRefs } from "./refs";

type MessageRow = typeof messages.$inferSelect;

function hydrate(rows: readonly MessageRow[], viewerId: string): MessageView[] {
  if (rows.length === 0) return [];
  const postIds = [...new Set(rows.flatMap((r) => r.postId ?? []))];
  // 共有された投稿でも、受け取った人が見られないものは中身を出さない
  const shared = new Map(
    postIds.length === 0
      ? []
      : db
          .select({
            id: posts.id,
            genre: posts.genre,
            kind: posts.kind,
            authorId: posts.authorId,
          })
          .from(posts)
          .where(and(inArray(posts.id, postIds), visiblePost(viewerId)))
          .all()
          .map((p) => [p.id, p]),
  );
  const covers = postCovers([...shared.keys()]);
  const people = userRefs([
    ...rows.map((r) => r.senderId),
    ...[...shared.values()].map((p) => p.authorId),
  ]);
  const files = mediaViews(rows.map((r) => r.mediaId));
  return rows.map((r) => {
    const post = r.postId ? shared.get(r.postId) : undefined;
    return {
      id: r.id,
      conversationId: r.conversationId,
      sender: requireRef(people, r.senderId),
      body: r.body,
      media: r.mediaId ? (files.get(r.mediaId) ?? null) : null,
      post: post
        ? {
            id: post.id,
            genre: post.genre,
            kind: post.kind,
            author: requireRef(people, post.authorId),
            cover: covers.get(post.id) ?? null,
          }
        : null,
      createdAt: r.createdAt.toISOString(),
    };
  });
}

function requireMembership(viewer: Viewer, id: string) {
  const row = db
    .select()
    .from(conversationMembers)
    .where(
      and(
        eq(conversationMembers.conversationId, id),
        eq(conversationMembers.userId, viewer.id),
      ),
    )
    .get();
  if (!row) throw notFound("会話");
  return row;
}

const memberIds = (conversationId: string): string[] =>
  db
    .select({ id: conversationMembers.userId })
    .from(conversationMembers)
    .where(eq(conversationMembers.conversationId, conversationId))
    .all()
    .map((r) => r.id);

function toConversations(viewer: Viewer, ids: readonly string[]) {
  if (ids.length === 0) return new Map<string, ConversationView>();
  const rooms = db
    .select()
    .from(conversations)
    .where(inArray(conversations.id, [...ids]))
    .all();
  const members = groupBy(
    db
      .select()
      .from(conversationMembers)
      .where(inArray(conversationMembers.conversationId, [...ids]))
      .all(),
    (m) => m.conversationId,
  );
  const people = userRefs([...members.values()].flat().map((m) => m.userId));
  const result = new Map<string, ConversationView>();
  for (const room of rooms) {
    const list = members.get(room.id) ?? [];
    const last = db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, room.id))
      .orderBy(desc(messages.createdAt), desc(messages.id))
      .limit(1)
      .get();
    const readAt = list.find((m) => m.userId === viewer.id)?.lastReadAt;
    const unread = db
      .select({ n: sql<number>`count(*)` })
      .from(messages)
      .where(
        and(
          eq(messages.conversationId, room.id),
          ne(messages.senderId, viewer.id),
          sql`${messages.createdAt} > ${readAt?.getTime() ?? 0}`,
        ),
      )
      .get();
    const refs = list.map((m) => requireRef(people, m.userId));
    result.set(room.id, {
      id: room.id,
      title: room.title,
      isGroup: room.directKey === null,
      members: refs,
      others: refs.filter((p) => p.id !== viewer.id),
      last: last
        ? {
            body: last.body,
            senderId: last.senderId,
            createdAt: last.createdAt.toISOString(),
            kind: last.postId ? "post" : last.mediaId ? "media" : "text",
          }
        : null,
      unread: unread?.n ?? 0,
    });
  }
  return result;
}

export function listConversations(viewer: Viewer): ConversationView[] {
  const ids = db
    .select({ id: conversations.id })
    .from(conversationMembers)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationMembers.conversationId),
    )
    .where(eq(conversationMembers.userId, viewer.id))
    .orderBy(desc(conversations.lastMessageAt))
    .limit(100)
    .all()
    .map((r) => r.id);
  const found = toConversations(viewer, ids);
  return ids.flatMap((id) => found.get(id) ?? []);
}

export function getConversation(viewer: Viewer, id: string): ConversationView {
  requireMembership(viewer, id);
  const found = toConversations(viewer, [id]).get(id);
  if (!found) throw notFound("会話");
  return found;
}

/** 新しい順に返す。画面側で下から積む。 */
export function listMessages(
  viewer: Viewer,
  conversationId: string,
  cursor?: string,
  limit = 40,
): Page<MessageView> {
  requireMembership(viewer, conversationId);
  const after = decodeTimeCursor(cursor);
  const { rows, nextCursor } = toPage(
    db
      .select()
      .from(messages)
      .where(
        and(
          eq(messages.conversationId, conversationId),
          after
            ? sql`(${messages.createdAt}, ${messages.id}) < (${after.at.getTime()}, ${after.id})`
            : undefined,
        ),
      )
      .orderBy(desc(messages.createdAt), desc(messages.id))
      .limit(limit + 1)
      .all(),
    limit,
  );
  return { items: hydrate(rows, viewer.id), nextCursor };
}

/** 1対1なら既存の部屋を返し、なければ作る。 */
export function openConversation(
  viewer: Viewer,
  input: { userIds: readonly string[]; title: string | null },
): ConversationView {
  const others = [...new Set(input.userIds)].filter((id) => id !== viewer.id);
  if (others.length === 0) throw badRequest("相手を選んでください。");
  const found = db
    .select({ id: user.id })
    .from(user)
    .where(inArray(user.id, others))
    .all();
  if (found.length !== others.length) throw notFound("相手");
  if (others.some((id) => isBlockedBetween(viewer.id, id))) {
    throw forbidden("ブロック中の相手とは話せません。");
  }
  const directKey =
    others.length === 1 ? [viewer.id, others[0]].sort().join(":") : null;
  if (directKey) {
    const existing = db
      .select({ id: conversations.id })
      .from(conversations)
      .where(eq(conversations.directKey, directKey))
      .get();
    if (existing) return getConversation(viewer, existing.id);
  }
  const id = db.transaction((tx) => {
    const room = tx
      .insert(conversations)
      .values({ title: directKey ? null : input.title || null, directKey })
      .returning({ id: conversations.id })
      .get();
    tx.insert(conversationMembers)
      .values(
        [viewer.id, ...others].map((userId) => ({
          conversationId: room.id,
          userId,
        })),
      )
      .run();
    return room.id;
  });
  return getConversation(viewer, id);
}

export function sendMessage(
  viewer: Viewer,
  conversationId: string,
  input: { body: string; mediaId: string | null; postId: string | null },
): MessageView {
  requireMembership(viewer, conversationId);
  const members = memberIds(conversationId);
  const others = members.filter((id) => id !== viewer.id);
  if (others.length === 1 && isBlockedBetween(viewer.id, others[0])) {
    throw forbidden("ブロック中の相手には送れません。");
  }
  if (input.mediaId) {
    const file = db
      .select({ kind: media.kind })
      .from(media)
      .where(and(eq(media.id, input.mediaId), eq(media.ownerId, viewer.id)))
      .get();
    if (!file) throw badRequest("アップロードしたファイルが見つかりません。");
  }
  if (input.postId) {
    const post = db
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.id, input.postId), visiblePost(viewer.id)))
      .get();
    if (!post) throw notFound("投稿");
  }
  const now = new Date();
  const row = db.transaction((tx) => {
    tx.update(conversations)
      .set({ lastMessageAt: now })
      .where(eq(conversations.id, conversationId))
      .run();
    tx.update(conversationMembers)
      .set({ lastReadAt: now })
      .where(
        and(
          eq(conversationMembers.conversationId, conversationId),
          eq(conversationMembers.userId, viewer.id),
        ),
      )
      .run();
    return tx
      .insert(messages)
      .values({ ...input, conversationId, senderId: viewer.id, createdAt: now })
      .returning()
      .get();
  });
  for (const id of members) {
    publish(id, { type: "message", message: hydrate([row], id)[0] });
    if (id !== viewer.id) {
      publish(id, { type: "unread", counts: unreadCounts(id) });
    }
  }
  return hydrate([row], viewer.id)[0];
}

export function markConversationRead(viewer: Viewer, id: string) {
  requireMembership(viewer, id);
  db.update(conversationMembers)
    .set({ lastReadAt: new Date() })
    .where(
      and(
        eq(conversationMembers.conversationId, id),
        eq(conversationMembers.userId, viewer.id),
      ),
    )
    .run();
  const counts = unreadCounts(viewer.id);
  publish(viewer.id, { type: "unread", counts });
  return counts;
}

export function leaveConversation(viewer: Viewer, id: string): void {
  requireMembership(viewer, id);
  const room = db
    .select()
    .from(conversations)
    .where(eq(conversations.id, id))
    .get();
  if (room?.directKey) throw badRequest("1対1の会話からは抜けられません。");
  db.delete(conversationMembers)
    .where(
      and(
        eq(conversationMembers.conversationId, id),
        eq(conversationMembers.userId, viewer.id),
      ),
    )
    .run();
  if (memberIds(id).length === 0) {
    db.delete(conversations).where(eq(conversations.id, id)).run();
  }
}
