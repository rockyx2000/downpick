import { and, asc, count, desc, eq, exists, or, sql } from "drizzle-orm";
import { searchGenres } from "@/domain/genres";
import type { Page, PostView, SearchResults, Viewer } from "@/domain/types";
import { db } from "../db";
import {
  bands,
  postBands,
  postMedia,
  posts,
  postTags,
  user,
} from "../db/schema";
import { like, likePattern, notBlocked, visiblePost } from "./access";
import { searchBands } from "./bands";
import { listPosts } from "./posts";
import { toPeople } from "./users";

const nameKey = sql`lower(${user.name})`;

export function searchEverything(viewer: Viewer, query: string): SearchResults {
  const text = query.trim().replace(/^[@##]/, "");
  if (!text) return { people: [], genres: [], bands: [], tags: [] };
  const lower = text.normalize("NFKC").toLowerCase();
  const people = db
    .select()
    .from(user)
    .where(
      and(
        sql`${user.username} is not null`,
        sql`(${like(user.username, likePattern(lower, "contains"))} or ${like(nameKey, likePattern(lower, "contains"))})`,
        notBlocked(viewer.id, user.id),
      ),
    )
    .orderBy(
      sql`case when ${like(user.username, likePattern(lower, "prefix"))} then 0 else 1 end`,
      asc(user.username),
    )
    .limit(12)
    .all();
  const tags = db
    .select({ tag: postTags.tag, count: count() })
    .from(postTags)
    .innerJoin(posts, eq(posts.id, postTags.postId))
    .where(
      and(
        like(postTags.tag, likePattern(lower, "contains")),
        visiblePost(viewer.id),
      ),
    )
    .groupBy(postTags.tag)
    .orderBy(desc(count()), asc(postTags.tag))
    .limit(10)
    .all();
  return {
    people: toPeople(viewer, people),
    genres: searchGenres(text, 10).map((g) => g.slug),
    bands: searchBands(text, 10),
    tags,
  };
}

/** 本文、曲名、アーティスト名、写真の説明、タグづけしたバンドから探す。 */
export function searchPosts(
  viewer: Viewer,
  query: string,
  cursor?: string,
): Page<PostView> {
  const text = query.trim();
  if (!text) return { items: [], nextCursor: null };
  const pattern = likePattern(text, "contains");
  return listPosts(
    viewer.id,
    or(
      like(posts.caption, pattern),
      like(sql`coalesce(${posts.trackTitle}, '')`, pattern),
      like(sql`coalesce(${posts.trackArtist}, '')`, pattern),
      exists(
        db
          .select({ hit: sql`1` })
          .from(postMedia)
          .where(
            and(eq(postMedia.postId, posts.id), like(postMedia.alt, pattern)),
          ),
      ),
      exists(
        db
          .select({ hit: sql`1` })
          .from(postBands)
          .innerJoin(bands, eq(bands.id, postBands.bandId))
          .where(
            and(eq(postBands.postId, posts.id), like(bands.name, pattern)),
          ),
      ),
    ),
    cursor,
  );
}
