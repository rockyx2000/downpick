import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { getGenre, normalize } from "@/domain/genres";
import type {
  BandView,
  BandWithGenres,
  GenreStats,
  Viewer,
} from "@/domain/types";
import { db } from "../db";
import {
  bandFollows,
  bandGenres,
  bands,
  genreFollows,
  postBands,
  posts,
} from "../db/schema";
import { AppError, badRequest, notFound } from "../errors";
import { like, likePattern, visiblePost } from "./access";
import { gigsOfBand } from "./gigs";
import { bandsWithGenres } from "./refs";

/** URLに使う名前。日本語はそのまま残す。 */
export const slugify = (name: string): string =>
  name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/['’.,!?"]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export function searchBands(query: string, limit = 12): BandWithGenres[] {
  const key = normalize(query);
  if (!key) return [];
  const ids = db
    .select({ id: bands.id })
    .from(bands)
    .where(like(bands.nameKey, likePattern(key, "contains")))
    .orderBy(
      // 前方一致を先に、次に短い名前を
      sql`case when ${like(bands.nameKey, likePattern(key, "prefix"))} then 0 else 1 end`,
      sql`length(${bands.nameKey})`,
    )
    .limit(limit)
    .all()
    .map((r) => r.id);
  const found = bandsWithGenres(ids);
  return ids.flatMap((id) => found.get(id) ?? []);
}

export function bandsOfGenre(genre: string, limit = 24): BandWithGenres[] {
  const ids = db
    .select({ id: bandGenres.bandId })
    .from(bandGenres)
    .innerJoin(bands, eq(bands.id, bandGenres.bandId))
    .where(eq(bandGenres.genre, genre))
    .orderBy(asc(bands.isFictional), asc(bandGenres.position), asc(bands.name))
    .limit(limit)
    .all()
    .map((r) => r.id);
  const found = bandsWithGenres(ids);
  // ジャンルの解説に挙げた代表バンドを、挙げた順で先頭に置く
  const order = getGenre(genre).bands;
  const rank = (b: BandWithGenres) => {
    const i = order.indexOf(b.name);
    return i === -1 ? order.length : i;
  };
  return ids
    .flatMap((id) => found.get(id) ?? [])
    .sort((a, b) => rank(a) - rank(b));
}

export function getBand(viewer: Viewer, slug: string): BandView {
  const row = db.select().from(bands).where(eq(bands.slug, slug)).get();
  if (!row) throw notFound("バンド");
  const band = bandsWithGenres([row.id]).get(row.id);
  if (!band) throw notFound("バンド");
  const stats = db
    .select({
      n: count(),
      mine: sql<number>`coalesce(max(${bandFollows.userId} = ${viewer.id}), 0)`,
    })
    .from(bandFollows)
    .where(eq(bandFollows.bandId, row.id))
    .get();
  const tagged = db
    .select({ n: count() })
    .from(postBands)
    .innerJoin(posts, eq(posts.id, postBands.postId))
    .where(and(eq(postBands.bandId, row.id), visiblePost(viewer.id)))
    .get();
  return {
    ...band,
    isFictional: row.isFictional,
    followers: stats?.n ?? 0,
    following: stats?.mine === 1,
    postCount: tagged?.n ?? 0,
    gigs: gigsOfBand(viewer, row.id),
  };
}

export function setBandFollowed(
  viewer: Viewer,
  slug: string,
  on: boolean,
): void {
  const band = db
    .select({ id: bands.id })
    .from(bands)
    .where(eq(bands.slug, slug))
    .get();
  if (!band) throw notFound("バンド");
  if (on) {
    db.insert(bandFollows)
      .values({ userId: viewer.id, bandId: band.id })
      .onConflictDoNothing()
      .run();
  } else {
    db.delete(bandFollows)
      .where(
        and(eq(bandFollows.userId, viewer.id), eq(bandFollows.bandId, band.id)),
      )
      .run();
  }
}

export function createBand(
  viewer: Viewer | null,
  input: { name: string; genres: readonly string[]; isFictional?: boolean },
): BandWithGenres {
  const nameKey = normalize(input.name);
  const base = slugify(input.name);
  if (!nameKey || !base) {
    throw badRequest("バンド名に使える文字が含まれていません。");
  }
  const same = db
    .select({ name: bands.name })
    .from(bands)
    .where(eq(bands.nameKey, nameKey))
    .get();
  if (same) {
    throw new AppError(409, `「${same.name}」はすでに登録されています。`);
  }
  const taken = new Set(
    db
      .select({ slug: bands.slug })
      .from(bands)
      .where(like(bands.slug, likePattern(base, "prefix")))
      .all()
      .map((r) => r.slug),
  );
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  const id = db.transaction((tx) => {
    const row = tx
      .insert(bands)
      .values({
        slug,
        name: input.name,
        nameKey,
        isFictional: input.isFictional ?? false,
        addedById: viewer?.id,
      })
      .returning({ id: bands.id })
      .get();
    tx.insert(bandGenres)
      .values(
        [...new Set(input.genres)].map((genre, position) => ({
          bandId: row.id,
          genre,
          position,
        })),
      )
      .run();
    return row.id;
  });
  return bandsWithGenres([id]).get(id) as BandWithGenres;
}

/* ── ジャンル ───────────────────────────────────────────── */

export function genreStats(viewer: Viewer, slug: string): GenreStats {
  getGenre(slug);
  const people = db
    .select({
      n: count(),
      mine: sql<number>`coalesce(max(${genreFollows.userId} = ${viewer.id}), 0)`,
    })
    .from(genreFollows)
    .where(eq(genreFollows.genre, slug))
    .get();
  const written = db
    .select({ n: count() })
    .from(posts)
    .where(and(eq(posts.genre, slug), visiblePost(viewer.id)))
    .get();
  return {
    posts: written?.n ?? 0,
    people: people?.n ?? 0,
    following: people?.mine === 1,
  };
}

export function setGenreFollowed(
  viewer: Viewer,
  slug: string,
  on: boolean,
): void {
  const mine = db
    .select()
    .from(genreFollows)
    .where(eq(genreFollows.userId, viewer.id))
    .orderBy(asc(genreFollows.position))
    .all();
  if (on) {
    if (mine.some((g) => g.genre === slug)) return;
    if (mine.length >= 20) throw badRequest("選べるのは20ジャンルまでです。");
    db.insert(genreFollows)
      .values({
        userId: viewer.id,
        genre: slug,
        position: (mine.at(-1)?.position ?? -1) + 1,
      })
      .run();
    return;
  }
  // ジャンルを一つも持たない人はいない、という前提を崩さない
  if (mine.length === 1 && mine[0].genre === slug) {
    throw badRequest("好きなジャンルは最低1つ必要です。");
  }
  db.delete(genreFollows)
    .where(
      and(eq(genreFollows.userId, viewer.id), eq(genreFollows.genre, slug)),
    )
    .run();
}

/** 直近の投稿が多いジャンル。 */
export function busyGenres(
  viewer: Viewer,
  limit = 8,
  now = Date.now(),
): { genre: string; posts: number }[] {
  return db
    .select({ genre: posts.genre, posts: count() })
    .from(posts)
    .where(
      and(
        visiblePost(viewer.id),
        sql`${posts.createdAt} > ${now - 14 * 86_400_000}`,
      ),
    )
    .groupBy(posts.genre)
    .orderBy(desc(count()), asc(posts.genre))
    .limit(limit)
    .all();
}

/** 系統図に重ねる投稿数。 */
export const postsPerGenre = (viewer: Viewer): Record<string, number> =>
  Object.fromEntries(
    db
      .select({ genre: posts.genre, n: count() })
      .from(posts)
      .where(visiblePost(viewer.id))
      .groupBy(posts.genre)
      .all()
      .map((r) => [r.genre, r.n]),
  );

export const bandsByIds = (ids: readonly string[]): BandWithGenres[] => {
  const found = bandsWithGenres(ids);
  return ids.flatMap((id) => found.get(id) ?? []);
};

export const followedBands = (userId: string): BandWithGenres[] => {
  const ids = db
    .select({ id: bandFollows.bandId })
    .from(bandFollows)
    .where(eq(bandFollows.userId, userId))
    .orderBy(desc(bandFollows.createdAt))
    .all()
    .map((r) => r.id);
  return bandsByIds(ids);
};

export const bandIdsByNames = (names: readonly string[]) =>
  new Map(
    db
      .select({ id: bands.id, name: bands.name })
      .from(bands)
      .where(inArray(bands.name, [...names]))
      .all()
      .map((b) => [b.name, b.id]),
  );
