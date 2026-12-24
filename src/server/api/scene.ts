import { Hono } from "hono";
import { z } from "zod";
import { isGenreSlug } from "@/domain/genres";
import {
  attendanceSchema,
  createBandSchema,
  createGigSchema,
  createStorySchema,
  querySchema,
} from "@/domain/schemas";
import { notFound } from "../errors";
import * as bands from "../services/bands";
import * as gigs from "../services/gigs";
import { searchEverything } from "../services/search";
import * as stories from "../services/stories";
import { type AppEnv, ok, valid } from "./context";

const requireGenre = (slug: string) => {
  if (!isGenreSlug(slug)) throw notFound("ジャンル");
  return slug;
};

export const sceneRoutes = new Hono<AppEnv>()
  .get("/search", valid("query", querySchema), (c) =>
    c.json(searchEverything(c.var.viewer, c.req.valid("query").q), 200),
  )
  .put("/genres/:slug/follow", (c) => {
    bands.setGenreFollowed(
      c.var.viewer,
      requireGenre(c.req.param("slug")),
      true,
    );
    return c.json(ok, 200);
  })
  .delete("/genres/:slug/follow", (c) => {
    bands.setGenreFollowed(
      c.var.viewer,
      requireGenre(c.req.param("slug")),
      false,
    );
    return c.json(ok, 200);
  })
  .get("/bands", valid("query", querySchema), (c) =>
    c.json(bands.searchBands(c.req.valid("query").q), 200),
  )
  .post("/bands", valid("json", createBandSchema), (c) =>
    c.json(bands.createBand(c.var.viewer, c.req.valid("json")), 200),
  )
  .put("/bands/:slug/follow", (c) => {
    bands.setBandFollowed(c.var.viewer, c.req.param("slug"), true);
    return c.json(ok, 200);
  })
  .delete("/bands/:slug/follow", (c) => {
    bands.setBandFollowed(c.var.viewer, c.req.param("slug"), false);
    return c.json(ok, 200);
  })
  .get(
    "/gigs",
    valid("query", z.object({ when: z.enum(["upcoming", "past"]) })),
    (c) => c.json(gigs.listGigs(c.var.viewer, c.req.valid("query").when), 200),
  )
  .post("/gigs", valid("json", createGigSchema), (c) =>
    c.json(gigs.createGig(c.var.viewer, c.req.valid("json")), 200),
  )
  .get("/gigs/:id", (c) =>
    c.json(gigs.getGig(c.var.viewer, c.req.param("id")), 200),
  )
  .delete("/gigs/:id", async (c) => {
    await gigs.deleteGig(c.var.viewer, c.req.param("id"));
    return c.json(ok, 200);
  })
  .put("/gigs/:id/attendance", valid("json", attendanceSchema), (c) =>
    c.json(
      gigs.setAttendance(
        c.var.viewer,
        c.req.param("id"),
        c.req.valid("json").status,
      ),
      200,
    ),
  )
  .get("/stories", (c) => c.json(stories.storyTray(c.var.viewer), 200))
  .post("/stories", valid("json", createStorySchema), (c) => {
    stories.createStory(c.var.viewer, c.req.valid("json"));
    return c.json(ok, 200);
  })
  .put(
    "/stories/:id/view",
    valid("json", z.object({ level: z.int().min(0).max(11).nullable() })),
    (c) => {
      stories.viewStory(
        c.var.viewer,
        c.req.param("id"),
        c.req.valid("json").level,
      );
      return c.json(ok, 200);
    },
  )
  .delete("/stories/:id", async (c) => {
    await stories.deleteStory(c.var.viewer, c.req.param("id"));
    return c.json(ok, 200);
  });
