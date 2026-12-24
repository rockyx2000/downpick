import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterAll } from "vitest";
import type { RiffPart } from "@/domain/riffs";
import type { CreatePostInput } from "@/domain/schemas";
import type { PostView, Viewer } from "@/domain/types";
import { newId } from "@/lib/id";

process.env.UPLOAD_DIR = fs.mkdtempSync(
  path.join(os.tmpdir(), "downpick-test-"),
);
afterAll(() => {
  fs.rmSync(process.env.UPLOAD_DIR as string, { recursive: true, force: true });
});

const { migrateDatabase } = await import("@/server/db/migrate");
const { db, tables } = await import("@/server/db");
const { createPost } = await import("@/server/services/posts");
const { setFavoriteGenres } = await import("@/server/services/users");
migrateDatabase();

export { db, tables };
export const HOUR = 3_600_000;

let count = 0;
export function person(
  input: {
    username?: string;
    isPrivate?: boolean;
    role?: Viewer["role"];
    genres?: string[];
  } = {},
): Viewer {
  count++;
  const viewer: Viewer = {
    id: newId(),
    username: input.username ?? `metalhead_${count}`,
    name: `メタラー${count}`,
    image: null,
    role: input.role ?? "member",
    isPrivate: input.isPrivate ?? false,
  };
  db.insert(tables.user)
    .values({ ...viewer, email: `${viewer.username}@test.invalid` })
    .run();
  setFavoriteGenres(viewer.id, input.genres ?? ["heavy-metal"]);
  return viewer;
}

/** ファイルの中身はいらないテスト用に、台帳だけ作る。 */
export function file(
  owner: Viewer,
  kind: "image" | "audio" = "image",
  values: Partial<typeof tables.media.$inferInsert> = {},
): string {
  return db
    .insert(tables.media)
    .values({
      ownerId: owner.id,
      kind,
      file: `none/${newId()}`,
      mime: kind === "image" ? "image/webp" : "audio/wav",
      bytes: 1,
      durationMs: kind === "audio" ? 10_000 : null,
      ...values,
    })
    .returning({ id: tables.media.id })
    .get().id;
}

const EMPTY: CreatePostInput = {
  genre: "heavy-metal",
  caption: "",
  media: [],
  riff: null,
  trackTitle: "",
  trackArtist: "",
  bandIds: [],
  gigId: null,
  commentsOff: false,
};

export const photo = (
  author: Viewer,
  input: Partial<CreatePostInput> = {},
): PostView =>
  createPost(author, {
    ...EMPTY,
    media: [{ id: file(author), alt: "" }],
    ...input,
  });

export const riff = (
  author: Viewer,
  input: {
    over?: string;
    offsetMs?: number;
    part?: RiffPart;
    genre?: string;
  } = {},
): PostView =>
  createPost(author, {
    ...EMPTY,
    genre: input.genre ?? "djent",
    riff: {
      mediaId: file(author, "audio"),
      part: input.part ?? "guitar",
      bpm: 120,
      tuning: null,
      parentId: input.over ?? null,
      offsetMs: input.offsetMs ?? 0,
    },
  });

/** 投稿の日時を、いまから hours 時間前にする。 */
export function backdate(post: PostView, hours: number): PostView {
  db.update(tables.posts)
    .set({ createdAt: new Date(Date.now() - hours * HOUR) })
    .where(eq(tables.posts.id, post.id))
    .run();
  return post;
}

export const ids = (list: readonly { id: string }[]) => list.map((x) => x.id);
