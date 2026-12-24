import { asc, eq, inArray } from "drizzle-orm";
import { genreBySlug } from "@/domain/genres";
import type { VestInput } from "@/domain/schemas";
import type { PatchSource, VestPatch, Viewer } from "@/domain/types";
import { db } from "../db";
import { gigs, vestPatches } from "../db/schema";
import { badRequest } from "../errors";
import { bandsByIds, followedBands } from "./bands";
import { favoriteGenres } from "./feed";
import { gigsOfUser } from "./gigs";

/** 縫えるのは、フォロー中のバンド、好きなジャンル、参戦したライブだけ。 */
export function patchSources(viewer: Viewer): PatchSource[] {
  return [
    ...followedBands(viewer.id).map((b) => ({
      kind: "band" as const,
      refId: b.id,
      label: b.name,
      genre: b.genres[0] ?? null,
      href: `/bands/${encodeURIComponent(b.slug)}`,
    })),
    ...favoriteGenres(viewer.id).map((slug) => ({
      kind: "genre" as const,
      refId: slug,
      label: genreBySlug.get(slug)?.name ?? slug,
      genre: slug,
      href: `/genres/${slug}`,
    })),
    ...gigsOfUser(viewer, viewer.id)
      .filter((g) => g.isPast)
      .map((g) => ({
        kind: "gig" as const,
        refId: g.id,
        label: g.title,
        genre: g.bands[0]?.genres[0] ?? null,
        href: `/gigs/${g.id}`,
      })),
  ];
}

export function getVest(userId: string): VestPatch[] {
  const rows = db
    .select()
    .from(vestPatches)
    .where(eq(vestPatches.userId, userId))
    .orderBy(asc(vestPatches.z))
    .all();
  const refs = (kind: VestPatch["kind"]) =>
    rows.filter((r) => r.kind === kind).map((r) => r.refId);
  const bandById = new Map(bandsByIds(refs("band")).map((b) => [b.id, b]));
  const gigIds = refs("gig");
  const gigTitles = new Map(
    gigIds.length === 0
      ? []
      : db
          .select({ id: gigs.id, title: gigs.title })
          .from(gigs)
          .where(inArray(gigs.id, gigIds))
          .all()
          .map((g) => [g.id, g.title]),
  );
  return rows.flatMap(({ userId: _, ...patch }) => {
    const band = bandById.get(patch.refId);
    const label =
      patch.kind === "band"
        ? band?.name
        : patch.kind === "genre"
          ? genreBySlug.get(patch.refId)?.name
          : gigTitles.get(patch.refId);
    if (!label) return [];
    return [
      {
        ...patch,
        label,
        genre: patch.kind === "genre" ? patch.refId : (band?.genres[0] ?? null),
      },
    ];
  });
}

export function saveVest(viewer: Viewer, input: VestInput): VestPatch[] {
  const allowed = new Set(
    patchSources(viewer).map((s) => `${s.kind}:${s.refId}`),
  );
  // すでに縫ってあるものは、フォローを外したあとも持ち続けてよい
  for (const p of getVest(viewer.id)) allowed.add(`${p.kind}:${p.refId}`);
  if (input.patches.some((p) => !allowed.has(`${p.kind}:${p.refId}`))) {
    throw badRequest(
      "縫えるのは、フォロー中のバンド、好きなジャンル、参戦したライブのパッチだけです。",
    );
  }
  db.transaction((tx) => {
    tx.delete(vestPatches).where(eq(vestPatches.userId, viewer.id)).run();
    if (input.patches.length > 0) {
      tx.insert(vestPatches)
        .values(input.patches.map((p, z) => ({ ...p, userId: viewer.id, z })))
        .run();
    }
  });
  return getVest(viewer.id);
}
