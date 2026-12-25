import { and, asc, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { ReportInput } from "@/domain/schemas";
import type { ReportView, Viewer } from "@/domain/types";
import { db } from "../db";
import { comments, posts, reports, user } from "../db/schema";
import { AppError, badRequest, forbidden, notFound } from "../errors";
import { requireComment } from "./comments";
import { postCovers } from "./covers";
import { requirePost } from "./posts";
import { requireRef, userRefs } from "./refs";

const requireModerator = (viewer: Viewer) => {
  if (viewer.role !== "moderator") throw forbidden();
};

/**
 * 通報された投稿は運営に開かれる。IDを知っているだけの人が鍵を外せないよう、
 * 投稿とコメントは、通報する人に見えているものに限る。(ADR 0038)
 */
function targetAuthor(viewer: Viewer, input: ReportInput) {
  const { targetType, targetId } = input;
  if (targetType === "post") return requirePost(targetId, viewer).authorId;
  if (targetType === "comment") {
    return requireComment(viewer, targetId).comment.authorId;
  }
  // 人は、相手にブロックされたあとでも通報できる。開かれるものはない
  return db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, targetId))
    .get()?.id;
}

export function createReport(viewer: Viewer, input: ReportInput): void {
  const authorId = targetAuthor(viewer, input);
  if (!authorId) throw notFound("通報の対象");
  if (authorId === viewer.id) throw badRequest("自分は通報できません。");
  const inserted = db
    .insert(reports)
    .values({ ...input, reporterId: viewer.id })
    .onConflictDoNothing()
    .run();
  if (inserted.changes === 0) {
    throw new AppError(409, "すでに通報しています。確認をお待ちください。");
  }
}

export function listReports(
  viewer: Viewer,
  state: "open" | "resolved",
): ReportView[] {
  requireModerator(viewer);
  const rows = db
    .select()
    .from(reports)
    .where(
      state === "open"
        ? isNull(reports.resolvedAt)
        : isNotNull(reports.resolvedAt),
    )
    .orderBy(
      state === "open" ? asc(reports.createdAt) : desc(reports.resolvedAt),
    )
    .limit(100)
    .all();
  const ids = (type: ReportInput["targetType"]) =>
    rows.filter((r) => r.targetType === type).map((r) => r.targetId);
  const postIds = ids("post");
  const commentIds = ids("comment");
  const postRows = new Map(
    postIds.length === 0
      ? []
      : db
          .select()
          .from(posts)
          .where(inArray(posts.id, postIds))
          .all()
          .map((p) => [p.id, p]),
  );
  const commentRows = new Map(
    commentIds.length === 0
      ? []
      : db
          .select()
          .from(comments)
          .where(inArray(comments.id, commentIds))
          .all()
          .map((c) => [c.id, c]),
  );
  const covers = postCovers(postIds);
  const people = userRefs([
    ...rows.map((r) => r.reporterId),
    ...ids("user"),
    ...[...postRows.values()].map((p) => p.authorId),
    ...[...commentRows.values()].map((c) => c.authorId),
  ]);
  const describe = (
    type: ReportInput["targetType"],
    id: string,
  ): ReportView["target"] => {
    if (type === "post") {
      const post = postRows.get(id);
      return post
        ? {
            author: requireRef(people, post.authorId),
            text: post.caption,
            href: `/p/${post.id}`,
            cover: covers.get(id) ?? null,
            genre: post.genre,
          }
        : null;
    }
    if (type === "comment") {
      const comment = commentRows.get(id);
      return comment
        ? {
            author: requireRef(people, comment.authorId),
            text: comment.body,
            href: `/p/${comment.postId}`,
            cover: null,
            genre: null,
          }
        : null;
    }
    const person = people.get(id);
    return person
      ? {
          author: person,
          text: person.name,
          href: `/u/${person.username}`,
          cover: null,
          genre: null,
        }
      : null;
  };
  return rows.map((r) => ({
    id: r.id,
    targetType: r.targetType,
    targetId: r.targetId,
    reason: r.reason,
    note: r.note,
    createdAt: r.createdAt.toISOString(),
    reporter: requireRef(people, r.reporterId),
    resolution: r.resolution,
    target: describe(r.targetType, r.targetId),
  }));
}

/** 同じ対象への通報は、まとめて片づける。 */
export function resolveReport(
  viewer: Viewer,
  id: string,
  resolution: "hidden" | "dismissed",
): void {
  requireModerator(viewer);
  const report = db.select().from(reports).where(eq(reports.id, id)).get();
  if (!report) throw notFound("通報");
  if (resolution === "hidden" && report.targetType === "user") {
    throw badRequest(
      "ユーザーは非表示にできません。投稿ごとに対応してください。",
    );
  }
  const now = new Date();
  db.transaction((tx) => {
    if (resolution === "hidden") {
      const table = report.targetType === "post" ? posts : comments;
      tx.update(table)
        .set({ hiddenAt: now })
        .where(eq(table.id, report.targetId))
        .run();
    }
    tx.update(reports)
      .set({ resolvedAt: now, resolvedById: viewer.id, resolution })
      .where(
        and(
          eq(reports.targetType, report.targetType),
          eq(reports.targetId, report.targetId),
          isNull(reports.resolvedAt),
        ),
      )
      .run();
  });
}

/** 非表示を取り消す。 */
export function restorePost(viewer: Viewer, postId: string): void {
  requireModerator(viewer);
  db.update(posts).set({ hiddenAt: null }).where(eq(posts.id, postId)).run();
}
