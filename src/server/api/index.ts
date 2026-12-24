import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { PickResponseByStatusCode } from "hono/client";
import { csrf } from "hono/csrf";
import { auth } from "../auth";
import { AppError } from "../errors";
import { limitWrites, withViewer } from "./context";
import { fileRoutes } from "./files";
import { peopleRoutes } from "./people";
import { postRoutes } from "./posts";
import { sceneRoutes } from "./scene";
import { talkRoutes } from "./talk";

const base = new Hono().basePath("/api");

base.onError((error, c) => {
  if (error instanceof AppError) {
    return c.json({ message: error.message }, error.status);
  }
  if ("getResponse" in error) return error.getResponse();
  console.error(error);
  return c.json(
    { message: "サーバーで問題が起きました。もう一度試してください。" },
    500,
  );
});
base.notFound((c) => c.json({ message: "そのURLには何もありません。" }, 404));

base.use(csrf());
base.use(async (c, next) => {
  // アップロードだけは files.ts 側の大きな上限を使う
  if (c.req.path === "/api/uploads") return next();
  return bodyLimit({
    maxSize: 256 * 1024,
    onError: () => {
      throw new AppError(413, "送る内容が大きすぎます。");
    },
  })(c, next);
});

/** デモ用の一発ログイン。DEMO_PASSWORD がある手元の環境だけで働く。(ADR 0012) */
base.post("/demo-login", async () => {
  const password = process.env.DEMO_PASSWORD;
  if (!password) throw new AppError(404, "デモは用意されていません。");
  return auth.api.signInUsername({
    body: { username: "aki_eleven", password },
    asResponse: true,
  });
});

base.use(withViewer);
base.use(limitWrites(240));

const routes = base
  .route("/", postRoutes)
  .route("/", peopleRoutes)
  .route("/", sceneRoutes)
  .route("/", talkRoutes)
  .route("/", fileRoutes);

export const api = routes;
/** 失敗はクライアント側の fetch が例外にするので、型は成功だけに絞る。 */
export type ApiType = PickResponseByStatusCode<typeof routes, 200>;
