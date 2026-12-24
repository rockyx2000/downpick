import { asc, eq, inArray } from "drizzle-orm";
import type {
  BandRef,
  BandWithGenres,
  MediaView,
  UserRef,
} from "@/domain/types";
import { db } from "../db";
import { bandGenres, bands, media, user } from "../db/schema";

/** 一覧を組み立てるときに使う、IDの束から参照をまとめて引く道具。 */

const unique = <T>(values: readonly (T | null | undefined)[]): T[] => [
  ...new Set(values.filter((v): v is T => v !== null && v !== undefined)),
];

const userRefColumns = {
  id: user.id,
  username: user.username,
  name: user.name,
  image: user.image,
};

export const toUserRef = (row: {
  id: string;
  username: string | null;
  name: string;
  image: string | null;
}): UserRef => ({
  id: row.id,
  username: row.username ?? row.id,
  name: row.name,
  image: row.image,
});

export function userRefs(
  ids: readonly (string | null | undefined)[],
): Map<string, UserRef> {
  const list = unique(ids);
  if (list.length === 0) return new Map();
  const rows = db
    .select(userRefColumns)
    .from(user)
    .where(inArray(user.id, list))
    .all();
  return new Map(rows.map((r) => [r.id, toUserRef(r)]));
}

export const requireRef = (refs: Map<string, UserRef>, id: string): UserRef => {
  const ref = refs.get(id);
  if (!ref) throw new Error(`利用者 ${id} が見つかりません`);
  return ref;
};

export const toMediaView = (
  row: typeof media.$inferSelect,
  alt = "",
): MediaView => ({
  id: row.id,
  kind: row.kind,
  width: row.width,
  height: row.height,
  thumbhash: row.thumbhash,
  durationMs: row.durationMs,
  alt,
});

export function mediaViews(
  ids: readonly (string | null | undefined)[],
): Map<string, MediaView> {
  const list = unique(ids);
  if (list.length === 0) return new Map();
  const rows = db.select().from(media).where(inArray(media.id, list)).all();
  return new Map(rows.map((r) => [r.id, toMediaView(r)]));
}

export function bandsWithGenres(
  ids: readonly string[],
): Map<string, BandWithGenres> {
  const list = unique(ids);
  if (list.length === 0) return new Map();
  const rows = db
    .select({
      id: bands.id,
      slug: bands.slug,
      name: bands.name,
      genre: bandGenres.genre,
    })
    .from(bands)
    .leftJoin(bandGenres, eq(bandGenres.bandId, bands.id))
    .where(inArray(bands.id, list))
    .orderBy(asc(bandGenres.position))
    .all();
  const result = new Map<string, BandWithGenres>();
  for (const { genre, ...band } of rows) {
    const entry = result.get(band.id) ?? { ...band, genres: [] };
    if (genre) entry.genres.push(genre);
    result.set(band.id, entry);
  }
  return result;
}

export const toBandRef = ({ id, slug, name }: BandRef): BandRef => ({
  id,
  slug,
  name,
});

export const groupBy = <T, K>(
  rows: readonly T[],
  key: (row: T) => K,
): Map<K, T[]> => {
  const map = new Map<K, T[]>();
  for (const row of rows) {
    const k = key(row);
    const list = map.get(k);
    if (list) list.push(row);
    else map.set(k, [row]);
  }
  return map;
};
