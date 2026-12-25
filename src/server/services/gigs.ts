import { and, asc, count, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import type { CreateGigInput } from "@/domain/schemas";
import type { GigView, Viewer } from "@/domain/types";
import { db } from "../db";
import {
  bandFollows,
  bands,
  follows,
  gigAttendance,
  gigBands,
  gigs,
  media,
} from "../db/schema";
import { badRequest, forbidden, notFound } from "../errors";
import { canSeeAuthor, notBlocked } from "./access";
import { deleteMediaIfUnused } from "./media";
import {
  bandsWithGenres,
  groupBy,
  mediaViews,
  requireRef,
  userRefs,
} from "./refs";

type GigRow = typeof gigs.$inferSelect;
/** 開演から6時間は「開催中」とみなし、予定の側に残す。 */
const LIVE_WINDOW_MS = 6 * 3_600_000;
const boundary = () => new Date(Date.now() - LIVE_WINDOW_MS);

function hydrate(rows: readonly GigRow[], viewer: Viewer): GigView[] {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const lineups = groupBy(
    db
      .select()
      .from(gigBands)
      .where(inArray(gigBands.gigId, ids))
      .orderBy(asc(gigBands.position))
      .all(),
    (r) => r.gigId,
  );
  const bandInfo = bandsWithGenres(
    [...lineups.values()].flat().map((l) => l.bandId),
  );
  const counts = new Map(
    db
      .select({
        gigId: gigAttendance.gigId,
        going: sql<number>`sum(${gigAttendance.status} = 'going')`,
        interested: sql<number>`sum(${gigAttendance.status} = 'interested')`,
        mine: sql<
          GigView["mine"]
        >`max(case when ${gigAttendance.userId} = ${viewer.id} then ${gigAttendance.status} end)`,
      })
      .from(gigAttendance)
      .where(inArray(gigAttendance.gigId, ids))
      .groupBy(gigAttendance.gigId)
      .all()
      .map((r) => [r.gigId, r]),
  );
  const friendRows = groupBy(
    db
      .select({ gigId: gigAttendance.gigId, userId: gigAttendance.userId })
      .from(gigAttendance)
      .innerJoin(
        follows,
        and(
          eq(follows.followeeId, gigAttendance.userId),
          eq(follows.followerId, viewer.id),
          eq(follows.status, "accepted"),
        ),
      )
      .where(
        and(
          inArray(gigAttendance.gigId, ids),
          eq(gigAttendance.status, "going"),
          notBlocked(viewer.id, gigAttendance.userId),
        ),
      )
      .all(),
    (r) => r.gigId,
  );
  const people = userRefs([...friendRows.values()].flat().map((f) => f.userId));
  const posters = mediaViews(rows.map((r) => r.posterId));
  const limit = boundary();
  return rows.map((r) => {
    const poster = r.posterId ? (posters.get(r.posterId) ?? null) : null;
    return {
      id: r.id,
      title: r.title,
      venue: r.venue,
      area: r.area,
      doorsAt: r.doorsAt?.toISOString() ?? null,
      startsAt: r.startsAt.toISOString(),
      price: r.price,
      about: r.about,
      poster: poster && { ...poster, alt: `${r.title}のフライヤー` },
      bands: (lineups.get(r.id) ?? []).flatMap(
        (l) => bandInfo.get(l.bandId) ?? [],
      ),
      going: counts.get(r.id)?.going ?? 0,
      interested: counts.get(r.id)?.interested ?? 0,
      mine: counts.get(r.id)?.mine ?? null,
      friends: (friendRows.get(r.id) ?? []).map((f) =>
        requireRef(people, f.userId),
      ),
      isPast: r.startsAt < limit,
      isMine: r.createdById === viewer.id,
    };
  });
}

export function listGigs(viewer: Viewer, when: "upcoming" | "past"): GigView[] {
  const upcoming = when === "upcoming";
  return hydrate(
    db
      .select()
      .from(gigs)
      .where(
        upcoming
          ? gte(gigs.startsAt, boundary())
          : lt(gigs.startsAt, boundary()),
      )
      .orderBy(upcoming ? asc(gigs.startsAt) : desc(gigs.startsAt))
      .limit(100)
      .all(),
    viewer,
  );
}

export function getGig(viewer: Viewer, id: string): GigView {
  const row = db.select().from(gigs).where(eq(gigs.id, id)).get();
  if (!row) throw notFound("ライブ");
  return hydrate([row], viewer)[0];
}

/**
 * そのライブに行く人。新しく手を挙げた人から。
 * いつどこにいるかがわかる情報なので、鍵アカウントは承認されたフォロワーにだけ見せる。
 */
export function gigPeople(viewer: Viewer, id: string) {
  const rows = db
    .select({ userId: gigAttendance.userId })
    .from(gigAttendance)
    .where(
      and(
        eq(gigAttendance.gigId, id),
        eq(gigAttendance.status, "going"),
        canSeeAuthor(viewer.id, gigAttendance.userId),
      ),
    )
    .orderBy(desc(gigAttendance.createdAt))
    .limit(60)
    .all();
  const people = userRefs(rows.map((r) => r.userId));
  return rows.map((r) => requireRef(people, r.userId));
}

export function gigsOfBand(viewer: Viewer, bandId: string): GigView[] {
  const rows = db
    .select({ gig: gigs })
    .from(gigBands)
    .innerJoin(gigs, eq(gigs.id, gigBands.gigId))
    .where(eq(gigBands.bandId, bandId))
    .orderBy(desc(gigs.startsAt))
    .limit(20)
    .all();
  return hydrate(
    rows.map((r) => r.gig),
    viewer,
  );
}

/**
 * その人の参戦記録と予定。
 * gigPeople と同じ理由で、鍵アカウントの分は承認されたフォロワーにだけ見せる。
 */
export function gigsOfUser(viewer: Viewer, userId: string): GigView[] {
  const rows = db
    .select({ gig: gigs })
    .from(gigAttendance)
    .innerJoin(gigs, eq(gigs.id, gigAttendance.gigId))
    .where(
      and(
        eq(gigAttendance.userId, userId),
        eq(gigAttendance.status, "going"),
        canSeeAuthor(viewer.id, gigAttendance.userId),
      ),
    )
    .orderBy(desc(gigs.startsAt))
    .limit(200)
    .all();
  return hydrate(
    rows.map((r) => r.gig),
    viewer,
  );
}

/** フォロー中のバンドが出る、または友だちが行く予定。 */
export function gigsForYou(viewer: Viewer, limit = 3): GigView[] {
  const mine = new Set(
    db
      .select({ gigId: gigBands.gigId })
      .from(gigBands)
      .innerJoin(bandFollows, eq(bandFollows.bandId, gigBands.bandId))
      .where(eq(bandFollows.userId, viewer.id))
      .all()
      .map((r) => r.gigId),
  );
  return listGigs(viewer, "upcoming")
    .map((g, order) => ({
      g,
      score:
        (g.mine ? 3 : 0) +
        (mine.has(g.id) ? 2 : 0) +
        Math.min(2, g.friends.length) -
        order * 0.05,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ g }) => g)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function createGig(viewer: Viewer, input: CreateGigInput): GigView {
  const bandIds = [...new Set(input.bandIds)];
  const found = db
    .select({ n: count() })
    .from(bands)
    .where(inArray(bands.id, bandIds))
    .get();
  if (found?.n !== bandIds.length) {
    throw badRequest("選んだバンドが見つかりません。");
  }
  if (input.posterId) {
    const poster = db
      .select({ kind: media.kind })
      .from(media)
      .where(and(eq(media.id, input.posterId), eq(media.ownerId, viewer.id)))
      .get();
    if (poster?.kind !== "image") {
      throw badRequest("フライヤーの画像が見つかりません。");
    }
  }
  const row = db.transaction((tx) => {
    const { bandIds: _, doorsAt, startsAt, ...values } = input;
    const gig = tx
      .insert(gigs)
      .values({
        ...values,
        doorsAt: doorsAt ? new Date(doorsAt) : null,
        startsAt: new Date(startsAt),
        createdById: viewer.id,
      })
      .returning()
      .get();
    tx.insert(gigBands)
      .values(
        bandIds.map((bandId, position) => ({
          gigId: gig.id,
          bandId,
          position,
        })),
      )
      .run();
    return gig;
  });
  return hydrate([row], viewer)[0];
}

export async function deleteGig(viewer: Viewer, id: string): Promise<void> {
  const row = db.select().from(gigs).where(eq(gigs.id, id)).get();
  if (!row) throw notFound("ライブ");
  if (row.createdById !== viewer.id) throw forbidden();
  db.delete(gigs).where(eq(gigs.id, id)).run();
  if (row.posterId) await deleteMediaIfUnused([row.posterId]);
}

export function setAttendance(
  viewer: Viewer,
  id: string,
  status: GigView["mine"],
): GigView {
  const gig = getGig(viewer, id);
  if (status === null) {
    db.delete(gigAttendance)
      .where(
        and(eq(gigAttendance.gigId, id), eq(gigAttendance.userId, viewer.id)),
      )
      .run();
  } else {
    if (gig.isPast && status === "interested") {
      throw badRequest("終わったライブには「参戦した」だけを記録できます。");
    }
    db.insert(gigAttendance)
      .values({ gigId: id, userId: viewer.id, status })
      .onConflictDoUpdate({
        target: [gigAttendance.gigId, gigAttendance.userId],
        set: { status },
      })
      .run();
  }
  return getGig(viewer, id);
}
