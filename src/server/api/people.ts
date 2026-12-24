import { Hono } from "hono";
import { z } from "zod";
import {
  eqSchema,
  genreListSchema,
  profileSchema,
  reportSchema,
  resolveReportSchema,
  vestSchema,
} from "@/domain/schemas";
import * as feed from "../services/feed";
import { gigsOfUser } from "../services/gigs";
import * as reports from "../services/reports";
import * as users from "../services/users";
import * as vest from "../services/vest";
import { type AppEnv, ok, valid } from "./context";

export const peopleRoutes = new Hono<AppEnv>()
  .patch("/me", valid("json", profileSchema), async (c) => {
    await users.updateProfile(c.var.viewer, c.req.valid("json"));
    return c.json(ok, 200);
  })
  .put("/me/genres", valid("json", genreListSchema), (c) => {
    users.setFavoriteGenres(c.var.viewer.id, c.req.valid("json").genres);
    return c.json(ok, 200);
  })
  .get("/me/eq", (c) => c.json(feed.getEq(c.var.viewer.id), 200))
  .put("/me/eq", valid("json", eqSchema), (c) =>
    c.json(feed.saveEq(c.var.viewer.id, c.req.valid("json")), 200),
  )
  .put("/me/vest", valid("json", vestSchema), (c) =>
    c.json(vest.saveVest(c.var.viewer, c.req.valid("json")), 200),
  )
  .get("/me/blocked", (c) => c.json(users.listBlocked(c.var.viewer), 200))
  .get("/people/suggested", (c) =>
    c.json(users.suggestPeople(c.var.viewer), 200),
  )
  .get("/people/:username", (c) =>
    c.json(users.getProfile(c.var.viewer, c.req.param("username")), 200),
  )
  .get(
    "/people/:username/:direction{followers|following}",
    valid(
      "param",
      z.object({
        username: z.string(),
        direction: z.enum(["followers", "following"]),
      }),
    ),
    (c) => {
      const { username, direction } = c.req.valid("param");
      return c.json(users.listFollows(c.var.viewer, username, direction), 200);
    },
  )
  .get("/people/:username/gigs", (c) => {
    const target = users.requireReachable(
      c.var.viewer,
      c.req.param("username"),
    );
    return c.json(gigsOfUser(c.var.viewer, target.id), 200);
  })
  .put("/people/:username/follow", (c) =>
    c.json(
      { follow: users.follow(c.var.viewer, c.req.param("username")) },
      200,
    ),
  )
  .delete("/people/:username/follow", (c) => {
    users.unfollow(c.var.viewer, c.req.param("username"));
    return c.json(ok, 200);
  })
  .put(
    "/people/:username/request",
    valid("json", z.object({ accept: z.boolean() })),
    (c) => {
      users.answerFollowRequest(
        c.var.viewer,
        c.req.param("username"),
        c.req.valid("json").accept,
      );
      return c.json(ok, 200);
    },
  )
  .put("/people/:username/block", (c) => {
    users.setBlocked(c.var.viewer, c.req.param("username"), true);
    return c.json(ok, 200);
  })
  .delete("/people/:username/block", (c) => {
    users.setBlocked(c.var.viewer, c.req.param("username"), false);
    return c.json(ok, 200);
  })
  .post("/reports", valid("json", reportSchema), (c) => {
    reports.createReport(c.var.viewer, c.req.valid("json"));
    return c.json(ok, 200);
  })
  .get(
    "/reports",
    valid("query", z.object({ state: z.enum(["open", "resolved"]) })),
    (c) =>
      c.json(
        reports.listReports(c.var.viewer, c.req.valid("query").state),
        200,
      ),
  )
  .put("/reports/:id", valid("json", resolveReportSchema), (c) => {
    reports.resolveReport(
      c.var.viewer,
      c.req.param("id"),
      c.req.valid("json").resolution,
    );
    return c.json(ok, 200);
  });
