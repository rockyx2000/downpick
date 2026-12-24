import { and } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import {
  createCommentSchema,
  createPostSchema,
  cursorSchema,
  genreSchema,
  levelSchema,
  updatePostSchema,
} from "@/domain/schemas";
import * as comments from "../services/comments";
import * as feed from "../services/feed";
import * as posts from "../services/posts";
import { restorePost } from "../services/reports";
import { searchPosts } from "../services/search";
import { requireReachable } from "../services/users";
import { type AppEnv, ok, valid } from "./context";

/** 一覧の種類。どれも同じ形のページを返すので、画面側の無限スクロールは1つで済む。 */
const listQuery = cursorSchema.extend({
  author: z.string().optional(),
  kind: z.enum(["media", "riff"]).optional(),
  genre: genreSchema.optional(),
  tag: z.string().max(40).optional(),
  band: z.string().optional(),
  gig: z.string().optional(),
  over: z.string().optional(),
  q: z.string().max(80).optional(),
});

export const postRoutes = new Hono<AppEnv>()
  .get(
    "/feed",
    valid(
      "query",
      cursorSchema.extend({ tab: z.enum(["eq", "following"]).default("eq") }),
    ),
    (c) => {
      const { tab, cursor } = c.req.valid("query");
      const { viewer } = c.var;
      return c.json(
        tab === "eq"
          ? feed.recommendedFeed(viewer.id, cursor)
          : feed.followingFeed(viewer.id, cursor),
        200,
      );
    },
  )
  .get("/posts", valid("query", listQuery), (c) => {
    const { viewer } = c.var;
    const query = c.req.valid("query");
    if (query.q) return c.json(searchPosts(viewer, query.q, query.cursor), 200);
    const author = query.author
      ? requireReachable(viewer, query.author)
      : undefined;
    return c.json(
      posts.listPosts(
        viewer.id,
        and(
          author ? posts.byAuthor(author.id) : undefined,
          query.kind ? posts.byKind(query.kind) : undefined,
          query.genre ? posts.byGenre(query.genre) : undefined,
          query.tag ? posts.byTag(query.tag) : undefined,
          query.band ? posts.byBand(query.band) : undefined,
          query.gig ? posts.byGig(query.gig) : undefined,
          query.over ? posts.layeredOn(query.over) : undefined,
        ),
        query.cursor,
      ),
      200,
    );
  })
  .get("/saved", valid("query", cursorSchema), (c) =>
    c.json(posts.listSaved(c.var.viewer.id, c.req.valid("query").cursor), 200),
  )
  .post("/posts", valid("json", createPostSchema), (c) =>
    c.json(posts.createPost(c.var.viewer, c.req.valid("json")), 200),
  )
  .get("/posts/:id", (c) =>
    c.json(posts.getPost(c.req.param("id"), c.var.viewer), 200),
  )
  .patch("/posts/:id", valid("json", updatePostSchema), (c) =>
    c.json(
      posts.updatePost(c.var.viewer, c.req.param("id"), c.req.valid("json")),
      200,
    ),
  )
  .delete("/posts/:id", async (c) => {
    await posts.deletePost(c.var.viewer, c.req.param("id"));
    return c.json(ok, 200);
  })
  .post("/posts/:id/restore", (c) => {
    restorePost(c.var.viewer, c.req.param("id"));
    return c.json(ok, 200);
  })
  .get("/posts/:id/horns", (c) =>
    c.json(posts.listHorns(c.var.viewer, c.req.param("id")), 200),
  )
  .put("/posts/:id/horns", valid("json", levelSchema), (c) =>
    c.json(
      posts.setHorns(
        c.var.viewer,
        c.req.param("id"),
        c.req.valid("json").level,
      ),
      200,
    ),
  )
  .put("/posts/:id/save", (c) => {
    posts.setSaved(c.var.viewer, c.req.param("id"), true);
    return c.json(ok, 200);
  })
  .delete("/posts/:id/save", (c) => {
    posts.setSaved(c.var.viewer, c.req.param("id"), false);
    return c.json(ok, 200);
  })
  .get("/posts/:id/comments", (c) =>
    c.json(comments.listComments(c.var.viewer, c.req.param("id")), 200),
  )
  .post("/posts/:id/comments", valid("json", createCommentSchema), (c) =>
    c.json(
      comments.addComment(c.var.viewer, c.req.param("id"), c.req.valid("json")),
      200,
    ),
  )
  .delete("/comments/:id", (c) => {
    comments.deleteComment(c.var.viewer, c.req.param("id"));
    return c.json(ok, 200);
  })
  .put("/comments/:id/horn", (c) => {
    comments.setCommentHorn(c.var.viewer, c.req.param("id"), true);
    return c.json(ok, 200);
  })
  .delete("/comments/:id/horn", (c) => {
    comments.setCommentHorn(c.var.viewer, c.req.param("id"), false);
    return c.json(ok, 200);
  });
