import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";
import type { CommentView, Viewer } from "@/domain/types";
import { db } from "../db";
import { commentHorns, comments, posts } from "../db/schema";
import { badRequest, forbidden, notFound } from "../errors";
import { notBlocked, visiblePost } from "./access";
import { notify } from "./notifications";
import { notifyMentions, requirePost } from "./posts";
import { requireRef, userRefs } from "./refs";

type CommentRow = typeof comments.$inferSelect;

function hydrate(
  rows: readonly CommentRow[],
  viewer: Viewer,
  postAuthorId: string,
): CommentView[] {
  if (rows.length === 0) return [];
  const authors = userRefs(rows.map((r) => r.authorId));
  const counts = new Map(
    db
      .select({
        id: commentHorns.commentId,
        n: count(),
        mine: sql<number>`max(${commentHorns.userId} = ${viewer.id})`,
      })
      .from(commentHorns)
      .where(
        inArray(
          commentHorns.commentId,
          rows.map((r) => r.id),
        ),
      )
      .groupBy(commentHorns.commentId)
      .all()
      .map((r) => [r.id, r]),
  );
  return rows.map((r) => ({
    id: r.id,
    postId: r.postId,
    parentId: r.parentId,
    author: requireRef(authors, r.authorId),
    body: r.body,
    createdAt: r.createdAt.toISOString(),
    horns: counts.get(r.id)?.n ?? 0,
    horned: counts.get(r.id)?.mine === 1,
    // 自分のコメントに加えて、自分の投稿についたコメントも片づけられる
    canDelete: r.authorId === viewer.id || postAuthorId === viewer.id,
    isMine: r.authorId === viewer.id,
  }));
}

export function listComments(viewer: Viewer, postId: string): CommentView[] {
  const post = requirePost(postId, viewer);
  const rows = db
    .select()
    .from(comments)
    .where(
      and(
        eq(comments.postId, postId),
        isNull(comments.hiddenAt),
        notBlocked(viewer.id, comments.authorId),
      ),
    )
    .orderBy(asc(comments.createdAt), asc(comments.id))
    .limit(500)
    .all();
  // 親が見えない返信は、宙に浮かせず一緒に隠す
  const visible = new Set(rows.map((r) => r.id));
  return hydrate(
    rows.filter((r) => r.parentId === null || visible.has(r.parentId)),
    viewer,
    post.authorId,
  );
}

export function addComment(
  viewer: Viewer,
  postId: string,
  input: { body: string; parentId: string | null },
): CommentView {
  const post = requirePost(postId, viewer);
  if (post.commentsOff) throw badRequest("この投稿はコメントを閉じています。");
  let parent: CommentRow | undefined;
  if (input.parentId) {
    parent = db
      .select()
      .from(comments)
      .where(and(eq(comments.id, input.parentId), eq(comments.postId, postId)))
      .get();
    if (!parent) throw notFound("返信先のコメント");
  }
  const row = db
    .insert(comments)
    .values({
      postId,
      authorId: viewer.id,
      body: input.body,
      // 返信への返信も、同じ段にそろえる
      parentId: parent ? (parent.parentId ?? parent.id) : null,
    })
    .returning()
    .get();
  const told: string[] = [];
  if (parent) {
    told.push(parent.authorId);
    notify({
      userId: parent.authorId,
      actorId: viewer.id,
      type: "reply",
      postId,
      commentId: row.id,
    });
  }
  if (!told.includes(post.authorId)) {
    told.push(post.authorId);
    notify({
      userId: post.authorId,
      actorId: viewer.id,
      type: "comment",
      postId,
      commentId: row.id,
    });
  }
  notifyMentions(viewer, post, input.body, { commentId: row.id, skip: told });
  return hydrate([row], viewer, post.authorId)[0];
}

export function requireComment(viewer: Viewer, id: string) {
  const row = db
    .select({ comment: comments, postAuthorId: posts.authorId })
    .from(comments)
    .innerJoin(posts, eq(posts.id, comments.postId))
    .where(
      and(
        eq(comments.id, id),
        isNull(comments.hiddenAt),
        visiblePost(viewer.id),
        notBlocked(viewer.id, comments.authorId),
      ),
    )
    .get();
  if (!row) throw notFound("コメント");
  return row;
}

export function deleteComment(viewer: Viewer, id: string): void {
  const { comment, postAuthorId } = requireComment(viewer, id);
  if (comment.authorId !== viewer.id && postAuthorId !== viewer.id) {
    throw forbidden();
  }
  db.delete(comments).where(eq(comments.id, id)).run();
}

export function setCommentHorn(viewer: Viewer, id: string, on: boolean): void {
  requireComment(viewer, id);
  if (on) {
    db.insert(commentHorns)
      .values({ commentId: id, userId: viewer.id })
      .onConflictDoNothing()
      .run();
  } else {
    db.delete(commentHorns)
      .where(
        and(eq(commentHorns.commentId, id), eq(commentHorns.userId, viewer.id)),
      )
      .run();
  }
}
