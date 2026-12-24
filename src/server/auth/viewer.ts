import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Viewer } from "@/domain/types";
import { favoriteGenres } from "../services/feed";
import { auth } from "./index";

type SessionUser = NonNullable<
  Awaited<ReturnType<typeof auth.api.getSession>>
>["user"];

export const toViewer = (u: SessionUser): Viewer => ({
  id: u.id,
  username: u.username ?? u.id,
  name: u.name,
  image: u.image ?? null,
  role: u.role === "moderator" ? "moderator" : "member",
  isPrivate: u.isPrivate ?? false,
});

export async function viewerFrom(source: Headers): Promise<Viewer | null> {
  const found = await auth.api.getSession({ headers: source });
  return found ? toViewer(found.user) : null;
}

/**
 * 画面側の入口。headers() を読むので、ここより後ろの処理は必ずリクエスト時に走る。
 * SQLite の読み取りは同期なので、これを通さずに読むとビルド時の値で固まる。(ADR 0022)
 */
export const getViewer = cache(
  async (): Promise<Viewer | null> => viewerFrom(await headers()),
);

/** ログイン済みで、好きなジャンルも選び終えた人だけを通す。 */
export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (favoriteGenres(viewer.id).length === 0) redirect("/welcome");
  return viewer;
}
