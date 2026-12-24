import { and, desc, eq, gte, inArray, or, sql } from "drizzle-orm";
import { type EqLevels, eqFromGenres, FLAT_EQ } from "@/domain/eq";
import { FAMILY_SLUGS, familyBySlug } from "@/domain/families";
import { genreBySlug, getGenre, soundSimilarity } from "@/domain/genres";
import type { Page, PostView } from "@/domain/types";
import { db } from "../db";
import {
  bands,
  comments,
  feedEq,
  follows,
  genreFollows,
  horns,
  postBands,
  posts,
  riffs,
} from "../db/schema";
import { badRequest } from "../errors";
import { visiblePost } from "./access";
import { followedBandIds, hydratePosts, listPosts } from "./posts";
import { groupBy } from "./refs";

/* ── 設定の読み書き ─────────────────────────────────────── */

export const favoriteGenres = (userId: string): string[] =>
  db
    .select({ genre: genreFollows.genre })
    .from(genreFollows)
    .where(eq(genreFollows.userId, userId))
    .orderBy(genreFollows.position)
    .all()
    .map((r) => r.genre);

export function getEq(userId: string): EqLevels {
  const row = db.select().from(feedEq).where(eq(feedEq.userId, userId)).get();
  return row
    ? { ...FLAT_EQ, ...row.levels }
    : eqFromGenres(favoriteGenres(userId));
}

export function saveEq(userId: string, levels: EqLevels): EqLevels {
  db.insert(feedEq)
    .values({ userId, levels })
    .onConflictDoUpdate({
      target: feedEq.userId,
      set: { levels, updatedAt: new Date() },
    })
    .run();
  return levels;
}

/* ── おすすめの並び ─────────────────────────────────────── */

const HOUR = 3_600_000;
/** 候補にする範囲。これより古い投稿は探す画面やジャンルのページに任せる。 */
const WINDOW_DAYS = 45;
const MAX_CANDIDATES = 600;

export type Candidate = {
  id: string;
  authorId: string;
  genre: string;
  createdAt: number;
  hornTotal: number;
  comments: number;
  bandIds: readonly string[];
};

export type Taste = {
  viewerId: string;
  eq: EqLevels;
  genres: readonly string[];
  following: ReadonlySet<string>;
  bands: ReadonlySet<string>;
};

export type Ranked = {
  id: string;
  score: number;
  reason: "following" | "band" | "genre" | "similar" | "eq";
  /** 理由の説明に使う対象 */
  of: string;
};

/**
 * 点数 = EQ × 新しさ × 反応 × つながり。掛け算なので、EQ が 0 なら必ず消える。
 * 式は公開しておき、なぜ出たかを投稿ごとに一言で説明する。(ADR 0006)
 */
export function scorePost(
  post: Candidate,
  taste: Taste,
  now: number,
): Ranked | null {
  const genre = getGenre(post.genre);
  const level = taste.eq[genre.family];
  if (level === 0) return null;

  const eqGain = (level / 11) ** 1.6;
  const ageHours = Math.max(0, now - post.createdAt) / HOUR;
  const freshness = 1 / (1 + ageHours / 30) ** 1.1;
  // 反応は対数で効かせる。人気者だけが並び続けないように
  const heat = 1 + Math.log2(1 + post.hornTotal / 11 + post.comments * 0.6) / 6;

  let affinity = 1;
  let reason: Ranked["reason"] = "eq";
  let of: string = genre.family;
  const nearest = taste.genres
    .map((slug) => ({
      slug,
      near: soundSimilarity(genre.sound, getGenre(slug).sound),
    }))
    .sort((a, b) => b.near - a.near)[0];
  if (nearest && nearest.slug !== post.genre && nearest.near > 0.86) {
    affinity *= 1.15;
    reason = "similar";
    of = nearest.slug;
  }
  if (taste.genres.includes(post.genre)) {
    affinity *= 1.5;
    reason = "genre";
    of = post.genre;
  }
  const band = post.bandIds.find((id) => taste.bands.has(id));
  if (band) {
    affinity *= 1.35;
    reason = "band";
    of = band;
  }
  if (taste.following.has(post.authorId)) {
    affinity *= 1.6;
    reason = "following";
    of = post.authorId;
  }
  return {
    id: post.id,
    score: eqGain * freshness * heat * affinity,
    reason,
    of,
  };
}

/** フォロー中の人がこの件数続いたら、次はまだフォローしていない人から選ぶ。 */
const FAMILIAR_STREAK = 3;

/**
 * 同じ人、同じ系統が続きすぎないように並べ直す。
 * 直前2件と重なるほど点を割り引き、毎回いちばん高いものを取る。
 * 知り合いだけで埋まらないよう、4件に1件は新しい出会いの席にする。
 */
export function diversify(
  ranked: readonly Ranked[],
  info: ReadonlyMap<string, { authorId: string; family: string }>,
): Ranked[] {
  const rest = [...ranked].sort((a, b) => b.score - a.score);
  const result: Ranked[] = [];
  while (rest.length > 0) {
    const recent = result.slice(-2).map((r) => info.get(r.id));
    const streak = result.slice(-FAMILIAR_STREAK);
    const wantsNew =
      streak.length === FAMILIAR_STREAK &&
      streak.every((r) => r.reason === "following") &&
      rest.some((r) => r.reason !== "following");
    let best = -1;
    let bestScore = -1;
    let looked = 0;
    // 先頭付近だけ見れば十分。全件を比べると件数の二乗で遅くなる
    for (let i = 0; i < rest.length && looked < 24; i++) {
      if (wantsNew && rest[i].reason === "following") continue;
      looked++;
      const me = info.get(rest[i].id);
      const penalty = recent.reduce(
        (p, r) =>
          p *
          (r?.authorId === me?.authorId ? 0.35 : 1) *
          (r?.family === me?.family ? 0.75 : 1),
        1,
      );
      const score = rest[i].score * penalty;
      if (score > bestScore) {
        best = i;
        bestScore = score;
      }
    }
    result.push(...rest.splice(best, 1));
  }
  return result;
}

const encode = (asOf: number, offset: number) =>
  `${asOf.toString(36)}.${offset}`;
function decode(cursor: string | undefined, now: number) {
  if (!cursor) return { asOf: now, offset: 0 };
  const [a, b] = cursor.split(".");
  const asOf = Number.parseInt(a, 36);
  const offset = Number(b);
  if (
    !Number.isSafeInteger(asOf) ||
    !Number.isSafeInteger(offset) ||
    offset < 0
  ) {
    throw badRequest("続きの位置が正しくありません。");
  }
  return { asOf, offset };
}

const describe = (
  ranked: Ranked,
  bandNames: ReadonlyMap<string, string>,
  eq: EqLevels,
): string => {
  switch (ranked.reason) {
    case "following":
      return "フォロー中";
    case "band":
      return `${bandNames.get(ranked.of) ?? "バンド"}をフォロー中`;
    case "genre":
      return "好きなジャンル";
    case "similar":
      return `${genreBySlug.get(ranked.of)?.name ?? ranked.of}に音が近い`;
    default: {
      const family = familyBySlug.get(ranked.of);
      return `${family?.name ?? ranked.of}を${eq[ranked.of as keyof EqLevels]}にしているから`;
    }
  }
};

export function recommendedFeed(
  viewerId: string,
  cursor?: string,
  limit = 10,
  now = Date.now(),
): Page<PostView> {
  const { asOf, offset } = decode(cursor, now);
  const eqLevels = getEq(viewerId);
  const audible = FAMILY_SLUGS.filter((slug) => eqLevels[slug] > 0);
  if (audible.length === 0) return { items: [], nextCursor: null };
  const taste: Taste = {
    viewerId,
    eq: eqLevels,
    genres: favoriteGenres(viewerId),
    following: new Set(
      db
        .select({ id: follows.followeeId })
        .from(follows)
        .where(
          and(eq(follows.followerId, viewerId), eq(follows.status, "accepted")),
        )
        .all()
        .map((r) => r.id),
    ),
    bands: followedBandIds(viewerId),
  };
  const rows = db
    .select({
      post: posts,
      hornTotal: sql<number>`(select coalesce(sum(${horns.level}), 0) from ${horns} where ${horns.postId} = ${posts.id})`,
      comments: sql<number>`(select count(*) from ${comments} where ${comments.postId} = ${posts.id} and ${comments.hiddenAt} is null)`,
    })
    .from(posts)
    .where(
      and(
        visiblePost(viewerId),
        sql`${posts.authorId} <> ${viewerId}`,
        gte(posts.createdAt, new Date(asOf - WINDOW_DAYS * 24 * HOUR)),
        // 読んでいる途中で並びが動かないよう、開いた時点より後の投稿は混ぜない
        sql`${posts.createdAt} <= ${asOf}`,
      ),
    )
    .orderBy(desc(posts.createdAt))
    .limit(MAX_CANDIDATES)
    .all();
  if (rows.length === 0) return { items: [], nextCursor: null };
  const byId = new Map(rows.map((r) => [r.post.id, r]));
  // 上に重ねられたリフは、いちばん上の1本に全員の音が入っている。下の層は並べない
  const covered = new Set(
    db
      .select({ postId: riffs.postId, parentId: riffs.parentId })
      .from(riffs)
      .where(inArray(riffs.postId, [...byId.keys()]))
      .all()
      .map((r) => r.parentId),
  );
  const tagged = groupBy(
    db
      .select({
        postId: postBands.postId,
        bandId: postBands.bandId,
        name: bands.name,
      })
      .from(postBands)
      .innerJoin(bands, eq(bands.id, postBands.bandId))
      .where(inArray(postBands.postId, [...byId.keys()]))
      .all(),
    (r) => r.postId,
  );
  const bandNames = new Map(
    [...tagged.values()].flat().map((t) => [t.bandId, t.name]),
  );
  const ranked = rows.flatMap(({ post, hornTotal, comments: n }) =>
    covered.has(post.id)
      ? []
      : (scorePost(
          {
            id: post.id,
            authorId: post.authorId,
            genre: post.genre,
            createdAt: post.createdAt.getTime(),
            hornTotal,
            comments: n,
            bandIds: (tagged.get(post.id) ?? []).map((t) => t.bandId),
          },
          taste,
          asOf,
        ) ?? []),
  );
  const ordered = diversify(
    ranked,
    new Map(
      rows.map(({ post }) => [
        post.id,
        { authorId: post.authorId, family: getGenre(post.genre).family },
      ]),
    ),
  );
  const page = ordered.slice(offset, offset + limit);
  const reasons = new Map(
    page.map((r) => [r.id, describe(r, bandNames, eqLevels)]),
  );
  return {
    items: hydratePosts(
      page.flatMap((r) => byId.get(r.id)?.post ?? []),
      viewerId,
      reasons,
    ),
    nextCursor:
      ordered.length > offset + limit ? encode(asOf, offset + limit) : null,
  };
}

/** フォロー中は加工しない。新しい順のまま、EQ もかけない。 */
export const followingFeed = (
  viewerId: string,
  cursor?: string,
): Page<PostView> =>
  listPosts(
    viewerId,
    or(
      eq(posts.authorId, viewerId),
      sql`exists (select 1 from ${follows} where ${follows.followerId} = ${viewerId} and ${follows.followeeId} = ${posts.authorId} and ${follows.status} = 'accepted')`,
    ),
    cursor,
    10,
  );
