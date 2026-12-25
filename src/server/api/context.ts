import { zValidator } from "@hono/zod-validator";
import type { ValidationTargets } from "hono";
import { createMiddleware } from "hono/factory";
import { type ZodType, z } from "zod";
import { ja } from "zod/locales";
import type { Viewer } from "@/domain/types";
import { signedInFrom } from "../auth/viewer";
import { AppError, badRequest } from "../errors";

// 個別に文を用意していない検査も、日本語で返す
z.config(ja());

export type AppEnv = { Variables: { viewer: Viewer; sessionId: string } };

/** ログインしていなければ 401。以降は c.var.viewer が必ずある。 */
export const withViewer = createMiddleware<AppEnv>(async (c, next) => {
  const found = await signedInFrom(c.req.raw.headers);
  if (!found) throw new AppError(401, "ログインしてください。");
  c.set("viewer", found.viewer);
  c.set("sessionId", found.sessionId);
  await next();
});

/** 入力の検査。最初の1件だけを、そのまま画面に出せる文で返す。 */
export const valid = <
  T extends ZodType,
  Target extends keyof ValidationTargets,
>(
  target: Target,
  schema: T,
) =>
  zValidator(target, schema, (result) => {
    if (!result.success) {
      throw badRequest(
        result.error.issues[0]?.message ?? "入力の形が正しくありません。",
      );
    }
  });

type Bucket = { count: number; resetAt: number };
const holder = globalThis as unknown as {
  downpickBuckets?: Map<string, Bucket>;
};
holder.downpickBuckets ??= new Map();
const buckets = holder.downpickBuckets;

/** 書き込みの回数制限。暴走した画面や連投からDBを守る最低限の歯止め。 */
export const limitWrites = (perMinute: number) =>
  createMiddleware<AppEnv>(async (c, next) => {
    if (c.req.method === "GET" || c.req.method === "HEAD") return next();
    const now = Date.now();
    const key = c.var.viewer.id;
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      buckets.set(key, { count: 1, resetAt: now + 60_000 });
    } else if (++bucket.count > perMinute) {
      throw new AppError(429, "操作が多すぎます。1分ほど待ってください。");
    }
    await next();
  });

export const ok = { ok: true } as const;
