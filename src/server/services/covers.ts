import { and, eq, inArray } from "drizzle-orm";
import type { MediaView } from "@/domain/types";
import { db } from "../db";
import { media, postMedia } from "../db/schema";
import { toMediaView } from "./refs";

/** 投稿の1枚目。通知やメッセージの小さな見出しに使う。 */
export function postCovers(postIds: readonly string[]): Map<string, MediaView> {
  if (postIds.length === 0) return new Map();
  const rows = db
    .select({ postId: postMedia.postId, alt: postMedia.alt, media })
    .from(postMedia)
    .innerJoin(media, eq(media.id, postMedia.mediaId))
    .where(
      and(inArray(postMedia.postId, [...postIds]), eq(postMedia.position, 0)),
    )
    .all();
  return new Map(rows.map((r) => [r.postId, toMediaView(r.media, r.alt)]));
}
