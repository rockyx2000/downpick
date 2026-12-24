import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNull,
  or,
  type SQL,
  sql,
  sum,
} from "drizzle-orm";
import { MAX_LAYERS, RIFF_MAX_MS } from "@/domain/riffs";
import type { CreatePostInput, UpdatePostInput } from "@/domain/schemas";
import { extractMentions, extractTags } from "@/domain/text";
import type {
  HornPerson,
  Page,
  PostView,
  RiffLayer,
  Viewer,
} from "@/domain/types";
import { db } from "../db";
import {
  bandFollows,
  bands,
  comments,
  follows,
  gigs,
  horns,
  media,
  postBands,
  postMedia,
  posts,
  postTags,
  reports,
  riffs,
  saves,
  user,
} from "../db/schema";
import { badRequest, forbidden, notFound } from "../errors";
import { notBlocked, visiblePost } from "./access";
import { decodeTimeCursor, toPage } from "./cursor";
import { deleteMediaIfUnused } from "./media";
import { notify, withdraw } from "./notifications";
import {
  groupBy,
  requireRef,
  toBandRef,
  toMediaView,
  toUserRef,
  userRefs,
} from "./refs";

export type PostRow = typeof posts.$inferSelect;

/* ── 読み取り ───────────────────────────────────────────── */

/** 重なりの底まで親をたどり、下から順の層にする。見えない層は飛ばす。 */
function riffLayers(
  postIds: readonly string[],
  viewerId: string,
): Map<string, RiffLayer[]> {
  type Row = {
    post: PostRow;
    riff: typeof riffs.$inferSelect;
    media: typeof media.$inferSelect;
    visible: number;
  };
  const known = new Map<string, Row>();
  let wanted = [...postIds];
  for (let depth = 0; depth < MAX_LAYERS && wanted.length > 0; depth++) {
    const rows: Row[] = db
      .select({
        post: posts,
        riff: riffs,
        media,
        visible: sql<number>`(${visiblePost(viewerId)})`,
      })
      .from(riffs)
      .innerJoin(posts, eq(posts.id, riffs.postId))
      .innerJoin(media, eq(media.id, riffs.mediaId))
      .where(inArray(riffs.postId, wanted))
      .all();
    for (const row of rows) known.set(row.post.id, row);
    wanted = rows.flatMap((r) =>
      r.riff.parentId && !known.has(r.riff.parentId) ? [r.riff.parentId] : [],
    );
  }
  const authors = userRefs([...known.values()].map((r) => r.post.authorId));
  const result = new Map<string, RiffLayer[]>();
  for (const id of postIds) {
    const chain: Row[] = [];
    for (let row = known.get(id); row; ) {
      chain.unshift(row);
      row = row.riff.parentId ? known.get(row.riff.parentId) : undefined;
    }
    let startMs = 0;
    const layers: RiffLayer[] = [];
    for (const { post, riff, media: audio, visible } of chain) {
      startMs += riff.offsetMs;
      if (!visible && post.id !== id) continue;
      layers.push({
        postId: post.id,
        mediaId: riff.mediaId,
        author: requireRef(authors, post.authorId),
        part: riff.part,
        bpm: riff.bpm,
        tuning: riff.tuning,
        durationMs: audio.durationMs ?? 0,
        peaks: audio.peaks ?? [],
        startMs,
      });
    }
    // 頭出しが負になる層があれば、全体を後ろへずらして 0 から始める
    const earliest = Math.min(0, ...layers.map((l) => l.startMs));
    result.set(
      id,
      layers.map((l) => ({ ...l, startMs: l.startMs - earliest })),
    );
  }
  return result;
}

/** 投稿の行を、画面に出せる形へまとめて組み立てる。 */
export function hydratePosts(
  rows: readonly PostRow[],
  viewerId: string,
  reasons: ReadonlyMap<string, string> = new Map(),
): PostView[] {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const authorIds = [...new Set(rows.map((r) => r.authorId))];
  const authors = userRefs(authorIds);

  const mediaByPost = groupBy(
    db
      .select({ postId: postMedia.postId, alt: postMedia.alt, media })
      .from(postMedia)
      .innerJoin(media, eq(media.id, postMedia.mediaId))
      .where(inArray(postMedia.postId, ids))
      .orderBy(asc(postMedia.position))
      .all(),
    (r) => r.postId,
  );
  const bandsByPost = groupBy(
    db
      .select({
        postId: postBands.postId,
        id: bands.id,
        slug: bands.slug,
        name: bands.name,
      })
      .from(postBands)
      .innerJoin(bands, eq(bands.id, postBands.bandId))
      .where(inArray(postBands.postId, ids))
      .orderBy(asc(bands.name))
      .all(),
    (r) => r.postId,
  );
  const hornsByPost = new Map(
    db
      .select({
        postId: horns.postId,
        total: sum(horns.level).mapWith(Number),
        people: count(),
        mine: sql<number>`max(case when ${horns.userId} = ${viewerId} then ${horns.level} else 0 end)`,
      })
      .from(horns)
      .where(inArray(horns.postId, ids))
      .groupBy(horns.postId)
      .all()
      .map(({ postId, ...h }) => [postId, h]),
  );
  const commentsByPost = new Map(
    db
      .select({ postId: comments.postId, n: count() })
      .from(comments)
      .where(
        and(
          inArray(comments.postId, ids),
          isNull(comments.hiddenAt),
          notBlocked(viewerId, comments.authorId),
        ),
      )
      .groupBy(comments.postId)
      .all()
      .map((r) => [r.postId, r.n]),
  );
  const saved = new Set(
    db
      .select({ postId: saves.postId })
      .from(saves)
      .where(and(eq(saves.userId, viewerId), inArray(saves.postId, ids)))
      .all()
      .map((r) => r.postId),
  );
  const following = new Set(
    db
      .select({ id: follows.followeeId })
      .from(follows)
      .where(
        and(
          eq(follows.followerId, viewerId),
          eq(follows.status, "accepted"),
          inArray(follows.followeeId, authorIds),
        ),
      )
      .all()
      .map((r) => r.id),
  );
  const gigIds = rows.flatMap((r) => r.gigId ?? []);
  const gigById = new Map(
    gigIds.length === 0
      ? []
      : db
          .select({ id: gigs.id, title: gigs.title })
          .from(gigs)
          .where(inArray(gigs.id, gigIds))
          .all()
          .map((g) => [g.id, g]),
  );
  const riffIds = rows.filter((r) => r.kind === "riff").map((r) => r.id);
  const layers = riffLayers(riffIds, viewerId);
  const stacked = new Map(
    riffIds.length === 0
      ? []
      : db
          .select({ parentId: riffs.parentId, n: count() })
          .from(riffs)
          .innerJoin(posts, eq(posts.id, riffs.postId))
          .where(and(inArray(riffs.parentId, riffIds), visiblePost(viewerId)))
          .groupBy(riffs.parentId)
          .all()
          .map((r) => [r.parentId, r.n]),
  );

  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    author: requireRef(authors, row.authorId),
    genre: row.genre,
    caption: row.caption,
    track: row.trackTitle
      ? { title: row.trackTitle, artist: row.trackArtist }
      : null,
    gig: row.gigId ? (gigById.get(row.gigId) ?? null) : null,
    bands: (bandsByPost.get(row.id) ?? []).map(toBandRef),
    media: (mediaByPost.get(row.id) ?? []).map((m) =>
      toMediaView(m.media, m.alt),
    ),
    riff:
      row.kind === "riff"
        ? {
            layers: layers.get(row.id) ?? [],
            stackedBy: stacked.get(row.id) ?? 0,
          }
        : null,
    horns: hornsByPost.get(row.id) ?? { total: 0, people: 0, mine: 0 },
    commentCount: commentsByPost.get(row.id) ?? 0,
    commentsOff: row.commentsOff,
    saved: saved.has(row.id),
    isMine: row.authorId === viewerId,
    following: following.has(row.authorId),
    hidden: row.hiddenAt !== null,
    edited: row.editedAt !== null,
    createdAt: row.createdAt.toISOString(),
    reason: reasons.get(row.id) ?? null,
  }));
}

/** 新しい順の投稿一覧。絞り込み条件だけを差し替えて使い回す。 */
export function listPosts(
  viewerId: string,
  where: SQL | undefined,
  cursor?: string,
  limit = 24,
): Page<PostView> {
  const after = decodeTimeCursor(cursor);
  const { rows, nextCursor } = toPage(
    db
      .select()
      .from(posts)
      .where(
        and(
          visiblePost(viewerId),
          where,
          after
            ? sql`(${posts.createdAt}, ${posts.id}) < (${after.at.getTime()}, ${after.id})`
            : undefined,
        ),
      )
      .orderBy(desc(posts.createdAt), desc(posts.id))
      .limit(limit + 1)
      .all(),
    limit,
  );
  return { items: hydratePosts(rows, viewerId), nextCursor };
}

export const byAuthor = (userId: string) => eq(posts.authorId, userId);
export const byKind = (kind: "media" | "riff") => eq(posts.kind, kind);
export const byGenre = (genre: string) => eq(posts.genre, genre);
export const byGenres = (list: readonly string[]) =>
  inArray(posts.genre, [...list]);
export const byGig = (gigId: string) => eq(posts.gigId, gigId);
export const byTag = (tag: string) =>
  sql`exists (select 1 from ${postTags} where ${postTags.postId} = ${posts.id} and ${postTags.tag} = ${tag})`;
export const byBand = (bandId: string) =>
  sql`exists (select 1 from ${postBands} where ${postBands.postId} = ${posts.id} and ${postBands.bandId} = ${bandId})`;
export const layeredOn = (postId: string) =>
  sql`exists (select 1 from ${riffs} where ${riffs.postId} = ${posts.id} and ${riffs.parentId} = ${postId})`;

/** 保存した投稿は、保存した順に並べる。 */
export function listSaved(
  viewerId: string,
  cursor?: string,
  limit = 24,
): Page<PostView> {
  const after = decodeTimeCursor(cursor);
  const { rows, nextCursor } = toPage(
    db
      .select({ post: posts, createdAt: saves.createdAt, id: posts.id })
      .from(saves)
      .innerJoin(posts, eq(posts.id, saves.postId))
      .where(
        and(
          eq(saves.userId, viewerId),
          visiblePost(viewerId),
          after
            ? sql`(${saves.createdAt}, ${posts.id}) < (${after.at.getTime()}, ${after.id})`
            : undefined,
        ),
      )
      .orderBy(desc(saves.createdAt), desc(posts.id))
      .limit(limit + 1)
      .all(),
    limit,
  );
  return {
    items: hydratePosts(
      rows.map((r) => r.post),
      viewerId,
    ),
    nextCursor,
  };
}

/** その投稿か、そこについたコメントが通報されている。 */
const isReported = sql`exists (
  select 1 from ${reports}
  where (${reports.targetType} = 'post' and ${reports.targetId} = ${posts.id})
     or (${reports.targetType} = 'comment' and ${reports.targetId} in
        (select ${comments.id} from ${comments} where ${comments.postId} = ${posts.id}))
)`;

/**
 * 見える投稿の行を返す。見えないときは、存在ごと伏せて 404 にする。
 * 運営が鍵アカウントや非表示の投稿を開けるのは、通報があったものに限る。(ADR 0021)
 */
export function requirePost(id: string, viewer: Viewer): PostRow {
  const visible = visiblePost(viewer.id);
  const row = db
    .select()
    .from(posts)
    .where(
      and(
        eq(posts.id, id),
        viewer.role === "moderator" ? or(visible, isReported) : visible,
      ),
    )
    .get();
  if (!row) throw notFound("投稿");
  return row;
}

export const getPost = (id: string, viewer: Viewer): PostView =>
  hydratePosts([requirePost(id, viewer)], viewer.id)[0];

/* ── 書き込み ───────────────────────────────────────────── */

export function createPost(viewer: Viewer, input: CreatePostInput): PostView {
  const mediaIds = input.media.map((m) => m.id);
  const wanted = [...mediaIds, ...(input.riff ? [input.riff.mediaId] : [])];
  if (new Set(wanted).size !== wanted.length) {
    throw badRequest("同じファイルが重なっています。");
  }
  const files = new Map(
    db
      .select()
      .from(media)
      .where(and(inArray(media.id, wanted), eq(media.ownerId, viewer.id)))
      .all()
      .map((m) => [m.id, m]),
  );
  if (files.size !== wanted.length) {
    throw badRequest("アップロードしたファイルが見つかりません。");
  }
  if (mediaIds.some((id) => files.get(id)?.kind === "audio")) {
    throw badRequest("音声はリフとして投稿してください。");
  }

  let depth = 1;
  let parentAuthorId: string | null = null;
  if (input.riff) {
    const audio = files.get(input.riff.mediaId);
    if (audio?.kind !== "audio") {
      throw badRequest("リフには音声ファイルが必要です。");
    }
    if ((audio.durationMs ?? 0) > RIFF_MAX_MS + 500) {
      throw badRequest("リフは60秒までです。");
    }
    if (input.riff.parentId) {
      const parentPost = requirePost(input.riff.parentId, viewer);
      const parent = db
        .select()
        .from(riffs)
        .where(eq(riffs.postId, parentPost.id))
        .get();
      if (!parent) throw badRequest("重ねる元がリフではありません。");
      if (parent.depth >= MAX_LAYERS) {
        throw badRequest(`重ねられるのは${MAX_LAYERS}層までです。`);
      }
      depth = parent.depth + 1;
      parentAuthorId = parentPost.authorId;
    }
  }
  if (input.bandIds.length > 0) {
    const found = db
      .select({ n: count() })
      .from(bands)
      .where(inArray(bands.id, input.bandIds))
      .get();
    if (found?.n !== new Set(input.bandIds).size) {
      throw badRequest("選んだバンドが見つかりません。");
    }
  }
  if (input.gigId) {
    const gig = db
      .select({ id: gigs.id })
      .from(gigs)
      .where(eq(gigs.id, input.gigId))
      .get();
    if (!gig) throw badRequest("選んだライブが見つかりません。");
  }

  const row = db.transaction((tx) => {
    const post = tx
      .insert(posts)
      .values({
        authorId: viewer.id,
        kind: input.riff ? "riff" : "media",
        genre: input.genre,
        caption: input.caption,
        trackTitle: input.trackTitle || null,
        trackArtist: input.trackTitle ? input.trackArtist || null : null,
        gigId: input.gigId,
        commentsOff: input.commentsOff,
      })
      .returning()
      .get();
    if (input.media.length > 0) {
      tx.insert(postMedia)
        .values(
          input.media.map((m, position) => ({
            postId: post.id,
            mediaId: m.id,
            position,
            alt: m.alt,
          })),
        )
        .run();
    }
    if (input.riff) {
      tx.insert(riffs)
        .values({ ...input.riff, postId: post.id, depth })
        .run();
    }
    if (input.bandIds.length > 0) {
      tx.insert(postBands)
        .values(input.bandIds.map((bandId) => ({ postId: post.id, bandId })))
        .run();
    }
    const tags = extractTags(input.caption);
    if (tags.length > 0) {
      tx.insert(postTags)
        .values(tags.map((tag) => ({ postId: post.id, tag })))
        .run();
    }
    return post;
  });

  if (parentAuthorId) {
    notify({
      userId: parentAuthorId,
      actorId: viewer.id,
      type: "layer",
      postId: row.id,
    });
  }
  notifyMentions(viewer, row, input.caption);
  return hydratePosts([row], viewer.id)[0];
}

/** 本文で名指しした相手へ知らせる。投稿を見られない相手には送らない。 */
export function notifyMentions(
  viewer: Viewer,
  post: PostRow,
  text: string,
  options: { commentId?: string; skip?: readonly string[] } = {},
): void {
  const names = extractMentions(text);
  if (names.length === 0) return;
  const people = db
    .select({ id: user.id })
    .from(user)
    .where(inArray(user.username, names))
    .all();
  for (const { id } of people) {
    if (options.skip?.includes(id)) continue;
    const visible = db
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.id, post.id), visiblePost(id)))
      .get();
    if (!visible) continue;
    notify({
      userId: id,
      actorId: viewer.id,
      type: "mention",
      postId: post.id,
      commentId: options.commentId,
    });
  }
}

export function updatePost(
  viewer: Viewer,
  id: string,
  input: UpdatePostInput,
): PostView {
  const post = requirePost(id, viewer);
  if (post.authorId !== viewer.id) throw forbidden();
  const row = db.transaction((tx) => {
    const updated = tx
      .update(posts)
      .set({ ...input, editedAt: new Date() })
      .where(eq(posts.id, id))
      .returning()
      .get();
    tx.delete(postTags).where(eq(postTags.postId, id)).run();
    const tags = extractTags(input.caption);
    if (tags.length > 0) {
      tx.insert(postTags)
        .values(tags.map((tag) => ({ postId: id, tag })))
        .run();
    }
    return updated;
  });
  return hydratePosts([row], viewer.id)[0];
}

export async function deletePost(viewer: Viewer, id: string): Promise<void> {
  const post = requirePost(id, viewer);
  if (post.authorId !== viewer.id) throw forbidden();
  const files = [
    ...db
      .select({ id: postMedia.mediaId })
      .from(postMedia)
      .where(eq(postMedia.postId, id))
      .all(),
    ...db
      .select({ id: riffs.mediaId })
      .from(riffs)
      .where(eq(riffs.postId, id))
      .all(),
  ];
  db.delete(posts).where(eq(posts.id, id)).run();
  await deleteMediaIfUnused(files.map((f) => f.id));
}

/** 何度送っても同じ結果になる。0 を送ると取り消し。 */
export function setHorns(
  viewer: Viewer,
  postId: string,
  level: number,
): PostView["horns"] {
  const post = requirePost(postId, viewer);
  if (level === 0) {
    db.delete(horns)
      .where(and(eq(horns.postId, postId), eq(horns.userId, viewer.id)))
      .run();
    withdraw({
      userId: post.authorId,
      actorId: viewer.id,
      type: "horns",
      postId,
    });
  } else {
    db.insert(horns)
      .values({ postId, userId: viewer.id, level })
      .onConflictDoUpdate({
        target: [horns.postId, horns.userId],
        set: { level, updatedAt: new Date() },
      })
      .run();
    notify({
      userId: post.authorId,
      actorId: viewer.id,
      type: "horns",
      postId,
      level,
    });
  }
  return hydratePosts([post], viewer.id)[0].horns;
}

export function listHorns(viewer: Viewer, postId: string): HornPerson[] {
  requirePost(postId, viewer);
  return db
    .select({
      id: user.id,
      username: user.username,
      name: user.name,
      image: user.image,
      level: horns.level,
    })
    .from(horns)
    .innerJoin(user, eq(user.id, horns.userId))
    .where(and(eq(horns.postId, postId), notBlocked(viewer.id, horns.userId)))
    .orderBy(desc(horns.level), desc(horns.updatedAt))
    .limit(200)
    .all()
    .map((r) => ({ ...toUserRef(r), level: r.level }));
}

export function setSaved(viewer: Viewer, postId: string, saved: boolean): void {
  requirePost(postId, viewer);
  if (saved) {
    db.insert(saves)
      .values({ userId: viewer.id, postId })
      .onConflictDoNothing()
      .run();
  } else {
    db.delete(saves)
      .where(and(eq(saves.userId, viewer.id), eq(saves.postId, postId)))
      .run();
  }
}

/** フォロー中のバンドのID。フィードの重みづけに使う。 */
export const followedBandIds = (userId: string): Set<string> =>
  new Set(
    db
      .select({ id: bandFollows.bandId })
      .from(bandFollows)
      .where(eq(bandFollows.userId, userId))
      .all()
      .map((r) => r.id),
  );
