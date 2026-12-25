import { z } from "zod";
import { FAMILY_SLUGS } from "./families";
import { isGenreSlug } from "./genres";
import { REPORT_REASONS } from "./moderation";
import { RIFF_PARTS, TUNINGS } from "./riffs";

/** 画面とAPIで共有する入力の決まり。文言は画面にそのまま出る。 */

export const idSchema = z.string().regex(/^[0-9A-Za-z_-]{6,64}$/, {
  error: "IDの形が正しくありません。",
});

/** ここにないジャンルは受け付けない。「ただ、メタル」を型で守る。(ADR 0002) */
export const genreSchema = z.string().refine(isGenreSlug, {
  error: "ジャンルを選んでください。",
});

export const usernameSchema = z
  .string()
  .regex(/^[a-z0-9_]{3,24}$/, {
    error: "ユーザー名は半角の英小文字、数字、_ で3〜24文字にしてください。",
  })
  .refine((v) => !RESERVED.has(v), {
    error: "このユーザー名は使えません。",
  });

const RESERVED = new Set([
  "admin",
  "administrator",
  "api",
  "downpick",
  "help",
  "moderator",
  "official",
  "root",
  "support",
  "system",
]);

const line = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label}は${max}文字までです。` });

const nameSchema = line(40, "名前").min(1, {
  error: "名前を入力してください。",
});

/**
 * 登録で受け取る項目は、この4つだけ。(ADR 0037)
 * メールアドレスとパスワードの中身は Better Auth が確かめる。
 */
export const signUpSchema = z.strictObject(
  {
    name: nameSchema,
    username: usernameSchema,
    email: z.unknown(),
    password: z.unknown(),
  },
  { error: "登録の内容が正しくありません。" },
);

export const profileSchema = z.object({
  name: nameSchema,
  bio: line(300, "自己紹介"),
  location: line(40, "地域"),
  isPrivate: z.boolean(),
  imageId: idSchema.nullable().optional(),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const genreListSchema = z.object({
  genres: z
    .array(genreSchema)
    .min(1, { error: "好きなジャンルを1つ以上選んでください。" })
    .max(20, { error: "選べるのは20ジャンルまでです。" })
    .refine((list) => new Set(list).size === list.length, {
      error: "同じジャンルが重なっています。",
    }),
});

export const levelSchema = z.object({
  level: z.int().min(0).max(11),
});

export const eqSchema = z.object(
  Object.fromEntries(
    FAMILY_SLUGS.map((slug) => [slug, z.int().min(0).max(11)]),
  ) as Record<(typeof FAMILY_SLUGS)[number], z.ZodInt>,
);

const captionSchema = line(2200, "本文");

const riffInputSchema = z.object({
  mediaId: idSchema,
  part: z.enum(RIFF_PARTS.map((p) => p.key)),
  bpm: z.int().min(20).max(400).nullable(),
  tuning: z.enum(TUNINGS).nullable(),
  parentId: idSchema.nullable(),
  offsetMs: z.int().min(-2000).max(2000),
});

export const createPostSchema = z
  .object({
    genre: genreSchema,
    caption: captionSchema,
    media: z
      .array(z.object({ id: idSchema, alt: line(300, "画像の説明") }))
      .max(10, { error: "1つの投稿に入れられるのは10点までです。" }),
    riff: riffInputSchema.nullable(),
    trackTitle: line(100, "曲名"),
    trackArtist: line(100, "アーティスト名"),
    bandIds: z
      .array(idSchema)
      .max(8, { error: "バンドは8組までタグづけできます。" }),
    gigId: idSchema.nullable(),
    commentsOff: z.boolean(),
  })
  .refine((v) => v.riff !== null || v.media.length > 0, {
    error: "写真、動画、リフのどれかを入れてください。",
  })
  .refine((v) => v.riff === null || v.media.length === 0, {
    error: "リフと写真は、別々に投稿してください。",
  });
export type CreatePostInput = z.infer<typeof createPostSchema>;

export const updatePostSchema = z.object({
  genre: genreSchema,
  caption: captionSchema,
  commentsOff: z.boolean(),
});
export type UpdatePostInput = z.infer<typeof updatePostSchema>;

export const createCommentSchema = z.object({
  body: line(1000, "コメント").min(1, {
    error: "コメントを入力してください。",
  }),
  parentId: idSchema.nullable(),
});

export const createBandSchema = z.object({
  name: line(80, "バンド名").min(1, { error: "バンド名を入力してください。" }),
  genres: z
    .array(genreSchema)
    .min(1, { error: "ジャンルを1つ以上選んでください。" })
    .max(3, { error: "ジャンルは3つまでです。" }),
});

export const createGigSchema = z
  .object({
    title: line(80, "タイトル").min(1, {
      error: "タイトルを入力してください。",
    }),
    venue: line(60, "会場").min(1, { error: "会場を入力してください。" }),
    area: line(20, "地域").min(1, { error: "地域を入力してください。" }),
    doorsAt: z.iso.datetime({ offset: true }).nullable(),
    startsAt: z.iso.datetime({
      offset: true,
      error: "開演日時を入力してください。",
    }),
    price: line(60, "料金"),
    about: line(1000, "説明"),
    posterId: idSchema.nullable(),
    bandIds: z
      .array(idSchema)
      .min(1, { error: "出演バンドを1組以上入れてください。" })
      .max(30, { error: "出演バンドは30組までです。" }),
  })
  .refine(
    (v) => !v.doorsAt || Date.parse(v.doorsAt) <= Date.parse(v.startsAt),
    {
      error: "開場は開演より前にしてください。",
      path: ["doorsAt"],
    },
  );
export type CreateGigInput = z.infer<typeof createGigSchema>;

export const attendanceSchema = z.object({
  status: z.enum(["going", "interested"]).nullable(),
});

export const createStorySchema = z.object({
  mediaId: idSchema,
  genre: genreSchema,
  caption: line(150, "ひとこと"),
});

export const createConversationSchema = z.object({
  userIds: z
    .array(idSchema)
    .min(1, { error: "相手を選んでください。" })
    .max(15, { error: "グループは16人までです。" }),
  title: line(40, "グループ名").nullable(),
});

export const sendMessageSchema = z
  .object({
    body: line(2000, "メッセージ"),
    mediaId: idSchema.nullable(),
    postId: idSchema.nullable(),
  })
  .refine((v) => v.body !== "" || v.mediaId || v.postId, {
    error: "メッセージを入力してください。",
  });

export const vestSchema = z.object({
  patches: z
    .array(
      z.object({
        kind: z.enum(["band", "genre", "gig"]),
        refId: z.string().min(1).max(64),
        shape: z.enum(["strip", "square", "round", "shield", "back"]),
        color: z.int().min(0).max(7),
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
        rotation: z.number().min(-180).max(180),
        scale: z.number().min(0.5).max(2),
      }),
    )
    .max(40, { error: "パッチは40枚までです。" }),
});
export type VestInput = z.infer<typeof vestSchema>;

export const reportSchema = z.object({
  targetType: z.enum(["post", "comment", "user"]),
  targetId: idSchema,
  reason: z.enum(REPORT_REASONS.map((r) => r.key)),
  note: line(500, "補足"),
});
export type ReportInput = z.infer<typeof reportSchema>;

export const resolveReportSchema = z.object({
  resolution: z.enum(["hidden", "dismissed"]),
});

export const cursorSchema = z.object({
  cursor: z.string().max(200).optional(),
});
export const querySchema = z.object({ q: z.string().trim().max(80) });
