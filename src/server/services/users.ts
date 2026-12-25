import {
  and,
  count,
  desc,
  eq,
  inArray,
  isNull,
  lt,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { closeness } from "@/domain/closeness";
import type { ProfileInput } from "@/domain/schemas";
import type { PersonView, ProfileView, Viewer } from "@/domain/types";
import { db } from "../db";
import {
  bandFollows,
  bands,
  blocks,
  follows,
  genreFollows,
  gigAttendance,
  gigs,
  media,
  posts,
  user,
} from "../db/schema";
import { badRequest, forbidden, notFound } from "../errors";
import { followState, isBlockedBetween, notBlocked } from "./access";
import { favoriteGenres } from "./feed";
import { deleteMediaIfUnused } from "./media";
import { notify, withdraw } from "./notifications";
import { groupBy, toBandRef, toUserRef } from "./refs";

type UserRow = typeof user.$inferSelect;

/**
 * ユーザー名で人を探す。
 * ユーザー名のない登録が残っていても、代わりに画面へ出しているIDで見つかるようにする。
 * 見つからないと、ブロックもできなくなる。(ADR 0037)
 */
export function findUser(username: string): UserRow {
  const row =
    db
      .select()
      .from(user)
      .where(eq(user.username, username.toLowerCase()))
      .get() ??
    db
      .select()
      .from(user)
      .where(and(eq(user.id, username), isNull(user.username)))
      .get();
  if (!row) throw notFound("ユーザー");
  return row;
}

/** ブロックされている相手のページは、存在しないのと同じに見せる。 */
export function requireReachable(viewer: Viewer, username: string): UserRow {
  const row = findUser(username);
  const blockedMe = db
    .select({ one: sql`1` })
    .from(blocks)
    .where(and(eq(blocks.blockerId, row.id), eq(blocks.blockedId, viewer.id)))
    .get();
  if (blockedMe) throw notFound("ユーザー");
  return row;
}

export function getProfile(viewer: Viewer, username: string): ProfileView {
  const row = requireReachable(viewer, username);
  const isMe = row.id === viewer.id;
  const follow = isMe ? "none" : followState(viewer.id, row.id);
  const blocked = !isMe && isBlockedBetween(viewer.id, row.id);
  const locked = !isMe && (blocked || (row.isPrivate && follow !== "accepted"));
  const one = (n: { n: number } | undefined) => n?.n ?? 0;
  const theirs = favoriteGenres(row.id);
  const mine = isMe ? [] : favoriteGenres(viewer.id);
  return {
    ...toUserRef(row),
    bio: row.bio,
    location: row.location,
    isPrivate: row.isPrivate,
    isMe,
    isModerator: row.role === "moderator",
    joinedAt: row.createdAt.toISOString(),
    follow,
    followsMe: !isMe && followState(row.id, viewer.id) === "accepted",
    blocked,
    locked,
    counts: {
      posts: one(
        db
          .select({ n: count() })
          .from(posts)
          .where(and(eq(posts.authorId, row.id), isNull(posts.hiddenAt)))
          .get(),
      ),
      followers: one(
        db
          .select({ n: count() })
          .from(follows)
          .where(
            and(eq(follows.followeeId, row.id), eq(follows.status, "accepted")),
          )
          .get(),
      ),
      following: one(
        db
          .select({ n: count() })
          .from(follows)
          .where(
            and(eq(follows.followerId, row.id), eq(follows.status, "accepted")),
          )
          .get(),
      ),
      gigs: one(
        db
          .select({ n: count() })
          .from(gigAttendance)
          .innerJoin(gigs, eq(gigs.id, gigAttendance.gigId))
          .where(
            and(
              eq(gigAttendance.userId, row.id),
              eq(gigAttendance.status, "going"),
              lt(gigs.startsAt, new Date()),
            ),
          )
          .get(),
      ),
    },
    genres: theirs,
    bands: db
      .select({ id: bands.id, slug: bands.slug, name: bands.name })
      .from(bandFollows)
      .innerJoin(bands, eq(bands.id, bandFollows.bandId))
      .where(eq(bandFollows.userId, row.id))
      .orderBy(bandFollows.createdAt)
      .limit(24)
      .all()
      .map(toBandRef),
    closeness: isMe ? null : closeness(mine, theirs),
    sharedGenres: theirs.filter((g) => mine.includes(g)),
  };
}

/** 人の一覧。検索、フォロワー、おすすめで共通。 */
export function toPeople(
  viewer: Viewer,
  rows: readonly UserRow[],
): PersonView[] {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const mine = favoriteGenres(viewer.id);
  const states = new Map(
    db
      .select({ id: follows.followeeId, status: follows.status })
      .from(follows)
      .where(
        and(
          eq(follows.followerId, viewer.id),
          inArray(follows.followeeId, ids),
        ),
      )
      .all()
      .map((r) => [r.id, r.status]),
  );
  const genresOf = groupBy(
    db
      .select()
      .from(genreFollows)
      .where(inArray(genreFollows.userId, ids))
      .orderBy(genreFollows.position)
      .all(),
    (r) => r.userId,
  );
  return rows.map((r) => {
    const theirs = (genresOf.get(r.id) ?? []).map((g) => g.genre);
    return {
      ...toUserRef(r),
      bio: r.bio,
      isMe: r.id === viewer.id,
      isPrivate: r.isPrivate,
      follow: states.get(r.id) ?? "none",
      genres: theirs,
      closeness: r.id === viewer.id ? null : closeness(mine, theirs),
    };
  });
}

export function listFollows(
  viewer: Viewer,
  username: string,
  direction: "followers" | "following",
): PersonView[] {
  const target = requireReachable(viewer, username);
  const profile = getProfile(viewer, username);
  if (profile.locked) throw forbidden("承認されたフォロワーだけが見られます。");
  const [self, other] =
    direction === "followers"
      ? [follows.followeeId, follows.followerId]
      : [follows.followerId, follows.followeeId];
  const rows = db
    .select({ user })
    .from(follows)
    .innerJoin(user, eq(user.id, other))
    .where(
      and(
        eq(self, target.id),
        eq(follows.status, "accepted"),
        notBlocked(viewer.id, user.id),
      ),
    )
    .orderBy(desc(follows.createdAt))
    .limit(300)
    .all();
  return toPeople(
    viewer,
    rows.map((r) => r.user),
  );
}

/** まだつながっていない中から、音が近い順に。 */
export function suggestPeople(viewer: Viewer, limit = 6): PersonView[] {
  const rows = db
    .select()
    .from(user)
    .where(
      and(
        ne(user.id, viewer.id),
        sql`${user.username} is not null`,
        notBlocked(viewer.id, user.id),
        sql`not exists (select 1 from ${follows} where ${follows.followerId} = ${viewer.id} and ${follows.followeeId} = ${user.id})`,
      ),
    )
    .limit(300)
    .all();
  return toPeople(viewer, rows)
    .filter((p) => p.genres.length > 0)
    .sort((a, b) => (b.closeness ?? 0) - (a.closeness ?? 0))
    .slice(0, limit);
}

export function follow(viewer: Viewer, username: string) {
  const target = requireReachable(viewer, username);
  if (target.id === viewer.id) throw badRequest("自分はフォローできません。");
  if (isBlockedBetween(viewer.id, target.id)) {
    throw forbidden("ブロック中の相手はフォローできません。");
  }
  const current = followState(viewer.id, target.id);
  if (current !== "none") return current;
  const status = target.isPrivate ? "pending" : "accepted";
  db.insert(follows)
    .values({ followerId: viewer.id, followeeId: target.id, status })
    .run();
  notify({
    userId: target.id,
    actorId: viewer.id,
    type: status === "pending" ? "follow_request" : "follow",
  });
  return status;
}

export function unfollow(viewer: Viewer, username: string): void {
  const target = findUser(username);
  db.delete(follows)
    .where(
      and(eq(follows.followerId, viewer.id), eq(follows.followeeId, target.id)),
    )
    .run();
  for (const type of ["follow", "follow_request"] as const) {
    withdraw({ userId: target.id, actorId: viewer.id, type });
  }
}

export function answerFollowRequest(
  viewer: Viewer,
  username: string,
  accept: boolean,
): void {
  const requester = findUser(username);
  const pending = and(
    eq(follows.followerId, requester.id),
    eq(follows.followeeId, viewer.id),
    eq(follows.status, "pending"),
  );
  const changed = accept
    ? db.update(follows).set({ status: "accepted" }).where(pending).run()
    : db.delete(follows).where(pending).run();
  if (changed.changes === 0) throw notFound("フォローの申請");
  withdraw({
    userId: viewer.id,
    actorId: requester.id,
    type: "follow_request",
  });
  if (accept) {
    notify({
      userId: requester.id,
      actorId: viewer.id,
      type: "follow_accepted",
    });
  }
}

export function setBlocked(
  viewer: Viewer,
  username: string,
  blocked: boolean,
): void {
  const target = findUser(username);
  if (target.id === viewer.id) throw badRequest("自分はブロックできません。");
  if (!blocked) {
    db.delete(blocks)
      .where(
        and(eq(blocks.blockerId, viewer.id), eq(blocks.blockedId, target.id)),
      )
      .run();
    return;
  }
  db.transaction((tx) => {
    tx.insert(blocks)
      .values({ blockerId: viewer.id, blockedId: target.id })
      .onConflictDoNothing()
      .run();
    // ブロックしたら、互いのフォローも切る
    tx.delete(follows)
      .where(
        or(
          and(
            eq(follows.followerId, viewer.id),
            eq(follows.followeeId, target.id),
          ),
          and(
            eq(follows.followerId, target.id),
            eq(follows.followeeId, viewer.id),
          ),
        ),
      )
      .run();
  });
}

export function listBlocked(viewer: Viewer): PersonView[] {
  const rows = db
    .select({ user })
    .from(blocks)
    .innerJoin(user, eq(user.id, blocks.blockedId))
    .where(eq(blocks.blockerId, viewer.id))
    .orderBy(desc(blocks.createdAt))
    .all();
  return toPeople(
    viewer,
    rows.map((r) => r.user),
  );
}

export async function updateProfile(
  viewer: Viewer,
  input: ProfileInput,
): Promise<void> {
  const { imageId, ...values } = input;
  if (imageId) {
    const image = db
      .select({ kind: media.kind })
      .from(media)
      .where(and(eq(media.id, imageId), eq(media.ownerId, viewer.id)))
      .get();
    if (image?.kind !== "image") {
      throw badRequest("プロフィール画像が見つかりません。");
    }
  }
  db.transaction((tx) => {
    tx.update(user)
      .set({
        ...values,
        ...(imageId === undefined ? {} : { image: imageId }),
        updatedAt: new Date(),
      })
      .where(eq(user.id, viewer.id))
      .run();
    // 鍵を外したら、待っていた申請はそのまま承認になる
    if (!values.isPrivate) {
      tx.update(follows)
        .set({ status: "accepted" })
        .where(eq(follows.followeeId, viewer.id))
        .run();
    }
  });
  if (imageId !== undefined && viewer.image && viewer.image !== imageId) {
    await deleteMediaIfUnused([viewer.image]);
  }
}

export function setFavoriteGenres(
  userId: string,
  genres: readonly string[],
): void {
  db.transaction((tx) => {
    tx.delete(genreFollows).where(eq(genreFollows.userId, userId)).run();
    tx.insert(genreFollows)
      .values(genres.map((genre, position) => ({ userId, genre, position })))
      .run();
  });
}
