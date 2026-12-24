import { and, asc, eq, gt, inArray, or, sql } from "drizzle-orm";
import type { StoryReel, StoryView, Viewer } from "@/domain/types";
import { db } from "../db";
import { follows, media, stories, storyViews } from "../db/schema";
import { badRequest, forbidden, notFound } from "../errors";
import { canSeeAuthor } from "./access";
import { deleteMediaIfUnused } from "./media";
import { groupBy, requireRef, toMediaView, userRefs } from "./refs";

/** 24時間で消える。 */
export const STORY_LIFETIME_MS = 24 * 3_600_000;

type Row = {
  story: typeof stories.$inferSelect;
  media: typeof media.$inferSelect;
};

function toReels(viewer: Viewer, rows: readonly Row[]): StoryReel[] {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.story.id);
  const views = groupBy(
    db.select().from(storyViews).where(inArray(storyViews.storyId, ids)).all(),
    (v) => v.storyId,
  );
  const people = userRefs([
    ...rows.map((r) => r.story.authorId),
    ...[...views.values()].flat().map((v) => v.viewerId),
  ]);
  const reels = groupBy(rows, (r) => r.story.authorId);
  return [...reels.entries()].map(([authorId, list]) => {
    const isMine = authorId === viewer.id;
    const items: StoryView[] = list.map(({ story, media: file }) => {
      const seenBy = views.get(story.id) ?? [];
      const mine = seenBy.find((v) => v.viewerId === viewer.id);
      return {
        id: story.id,
        media: toMediaView(file, story.caption || "ストーリー"),
        genre: story.genre,
        caption: story.caption,
        createdAt: story.createdAt.toISOString(),
        seen: isMine || mine !== undefined,
        level: mine?.level ?? 0,
        viewers: isMine
          ? seenBy
              .filter((v) => v.viewerId !== viewer.id)
              .map((v) => ({
                ...requireRef(people, v.viewerId),
                level: v.level,
              }))
              .sort((a, b) => (b.level ?? 0) - (a.level ?? 0))
          : null,
      };
    });
    return {
      author: requireRef(people, authorId),
      stories: items,
      allSeen: items.every((s) => s.seen),
    };
  });
}

const selectActive = (viewer: Viewer) =>
  db
    .select({ story: stories, media })
    .from(stories)
    .innerJoin(media, eq(media.id, stories.mediaId))
    .where(
      and(
        gt(stories.expiresAt, new Date()),
        canSeeAuthor(viewer.id, stories.authorId),
        or(
          eq(stories.authorId, viewer.id),
          sql`exists (select 1 from ${follows} where ${follows.followerId} = ${viewer.id} and ${follows.followeeId} = ${stories.authorId} and ${follows.status} = 'accepted')`,
        ),
      ),
    )
    .orderBy(asc(stories.createdAt))
    .all();

/** ホームの列。自分、未読、既読の順。 */
export function storyTray(viewer: Viewer): StoryReel[] {
  const latest = (r: StoryReel) => r.stories.at(-1)?.createdAt ?? "";
  const rank = (r: StoryReel) =>
    r.author.id === viewer.id ? 0 : r.allSeen ? 2 : 1;
  return toReels(viewer, selectActive(viewer)).sort(
    (a, b) => rank(a) - rank(b) || latest(b).localeCompare(latest(a)),
  );
}

export function reelOf(viewer: Viewer, authorId: string): StoryReel | null {
  const rows = db
    .select({ story: stories, media })
    .from(stories)
    .innerJoin(media, eq(media.id, stories.mediaId))
    .where(
      and(
        eq(stories.authorId, authorId),
        gt(stories.expiresAt, new Date()),
        canSeeAuthor(viewer.id, stories.authorId),
      ),
    )
    .orderBy(asc(stories.createdAt))
    .all();
  return toReels(viewer, rows)[0] ?? null;
}

export function createStory(
  viewer: Viewer,
  input: { mediaId: string; genre: string; caption: string },
): void {
  const file = db
    .select()
    .from(media)
    .where(and(eq(media.id, input.mediaId), eq(media.ownerId, viewer.id)))
    .get();
  if (!file || file.kind === "audio") {
    throw badRequest("ストーリーには写真か動画が必要です。");
  }
  const now = Date.now();
  db.insert(stories)
    .values({
      ...input,
      authorId: viewer.id,
      createdAt: new Date(now),
      expiresAt: new Date(now + STORY_LIFETIME_MS),
    })
    .run();
}

/** 見たことを記録し、メロイックがあれば一緒に残す。 */
export function viewStory(
  viewer: Viewer,
  id: string,
  level: number | null,
): void {
  const story = db
    .select({ authorId: stories.authorId })
    .from(stories)
    .where(and(eq(stories.id, id), canSeeAuthor(viewer.id, stories.authorId)))
    .get();
  if (!story) throw notFound("ストーリー");
  if (story.authorId === viewer.id) return;
  const insert = db
    .insert(storyViews)
    .values({ storyId: id, viewerId: viewer.id, level: level || null });
  if (level === null) insert.onConflictDoNothing().run();
  else {
    insert
      .onConflictDoUpdate({
        target: [storyViews.storyId, storyViews.viewerId],
        set: { level: level || null },
      })
      .run();
  }
}

export async function deleteStory(viewer: Viewer, id: string): Promise<void> {
  const story = db.select().from(stories).where(eq(stories.id, id)).get();
  if (!story) throw notFound("ストーリー");
  if (story.authorId !== viewer.id) throw forbidden();
  db.delete(stories).where(eq(stories.id, id)).run();
  await deleteMediaIfUnused([story.mediaId]);
}
