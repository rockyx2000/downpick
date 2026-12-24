import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { PEAK_COUNT } from "@/domain/riffs";
import { AppError, badRequest } from "../errors";
import { MAX_AV_BYTES, serveMedia, storeUpload } from "../services/media";
import type { AppEnv } from "./context";

const metaSchema = z.object({
  durationMs: z.number().positive().max(3_600_000).transform(Math.round),
  width: z.int().min(1).max(8192).optional(),
  height: z.int().min(1).max(8192).optional(),
  peaks: z.array(z.int().min(0).max(100)).length(PEAK_COUNT).optional(),
});

function parseMeta(value: unknown) {
  if (value === undefined) return null;
  try {
    return metaSchema.parse(JSON.parse(String(value)));
  } catch {
    throw badRequest("ファイルの情報を読み取れませんでした。");
  }
}

export const fileRoutes = new Hono<AppEnv>()
  .post(
    "/uploads",
    bodyLimit({
      maxSize: MAX_AV_BYTES + 1024 * 1024,
      onError: () => {
        throw new AppError(413, "ファイルが大きすぎます。120MBまでです。");
      },
    }),
    async (c) => {
      const body = await c.req.parseBody();
      if (!(body.file instanceof File)) {
        throw badRequest("ファイルを選んでください。");
      }
      const data = Buffer.from(await body.file.arrayBuffer());
      return c.json(
        await storeUpload(c.var.viewer, data, parseMeta(body.meta)),
        200,
      );
    },
  )
  .get("/media/:id", (c) =>
    serveMedia(c.req.param("id"), "full", c.req.header("range")),
  )
  .get("/media/:id/thumb", (c) =>
    serveMedia(c.req.param("id"), "thumb", c.req.header("range")),
  );
