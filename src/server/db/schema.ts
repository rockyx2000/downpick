import { relations, sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { EqLevels } from "@/domain/eq";
import { newId } from "@/lib/id";

const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => newId());
const at = () => integer({ mode: "timestamp_ms" });
const createdAt = () =>
  at()
    .notNull()
    .$defaultFn(() => new Date());

/* ── 認証(Better Auth が読み書きする) ───────────────────────── */

export const user = sqliteTable(
  "user",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    email: text().notNull().unique(),
    emailVerified: integer({ mode: "boolean" }).notNull().default(false),
    image: text(),
    createdAt: createdAt(),
    updatedAt: createdAt(),
    username: text().unique(),
    displayUsername: text(),
    bio: text().notNull().default(""),
    location: text().notNull().default(""),
    /** 鍵アカウント。フォローは承認制になる。 */
    isPrivate: integer({ mode: "boolean" }).notNull().default(false),
    role: text({ enum: ["member", "moderator"] })
      .notNull()
      .default("member"),
  },
  (t) => [index("user_created_idx").on(t.createdAt)],
);

export const session = sqliteTable(
  "session",
  {
    id: text().primaryKey(),
    expiresAt: at().notNull(),
    token: text().notNull().unique(),
    createdAt: createdAt(),
    updatedAt: createdAt(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = sqliteTable(
  "account",
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: at(),
    refreshTokenExpiresAt: at(),
    scope: text(),
    password: text(),
    createdAt: createdAt(),
    updatedAt: createdAt(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: at().notNull(),
    createdAt: createdAt(),
    updatedAt: createdAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/* ── ジャンルとバンド ────────────────────────────────────── */

/**
 * ジャンルの台帳。中身は src/domain/genre-data.ts が正で、起動時に同期する。
 * 投稿・ストーリー・バンドはここへの外部キーを必ず持つ。(ADR 0002)
 */
export const genres = sqliteTable("genres", {
  slug: text().primaryKey(),
  family: text().notNull(),
});

const genreRef = () => text().references(() => genres.slug);

export const bands = sqliteTable(
  "bands",
  {
    id: id(),
    slug: text().notNull().unique(),
    name: text().notNull(),
    /** 検索用に表記の揺れをならした名前 */
    nameKey: text().notNull(),
    /** デモ用に作った架空のバンド */
    isFictional: integer({ mode: "boolean" }).notNull().default(false),
    addedById: text().references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("bands_name_key_idx").on(t.nameKey)],
);

export const bandGenres = sqliteTable(
  "band_genres",
  {
    bandId: text()
      .notNull()
      .references(() => bands.id, { onDelete: "cascade" }),
    genre: genreRef().notNull(),
    position: integer().notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.bandId, t.genre] }),
    index("band_genres_genre_idx").on(t.genre),
  ],
);

/* ── メディア ───────────────────────────────────────────── */

export const media = sqliteTable(
  "media",
  {
    id: id(),
    ownerId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text({ enum: ["image", "video", "audio"] }).notNull(),
    /** data/uploads からの相対パス */
    file: text().notNull(),
    thumb: text(),
    mime: text().notNull(),
    bytes: integer().notNull(),
    width: integer(),
    height: integer(),
    durationMs: integer(),
    thumbhash: text(),
    /** 波形。0〜100 の整数が PEAK_COUNT 個 */
    peaks: text({ mode: "json" }).$type<number[]>(),
    createdAt: createdAt(),
  },
  (t) => [index("media_owner_idx").on(t.ownerId)],
);

const mediaRef = () => text().references(() => media.id);

/* ── ライブ ─────────────────────────────────────────────── */

export const gigs = sqliteTable(
  "gigs",
  {
    id: id(),
    title: text().notNull(),
    venue: text().notNull(),
    area: text().notNull(),
    doorsAt: at(),
    startsAt: at().notNull(),
    price: text().notNull().default(""),
    about: text().notNull().default(""),
    posterId: mediaRef(),
    createdById: text().references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("gigs_starts_idx").on(t.startsAt)],
);

export const gigBands = sqliteTable(
  "gig_bands",
  {
    gigId: text()
      .notNull()
      .references(() => gigs.id, { onDelete: "cascade" }),
    bandId: text()
      .notNull()
      .references(() => bands.id),
    position: integer().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gigId, t.bandId] }),
    index("gig_bands_band_idx").on(t.bandId),
  ],
);

/** going のまま開演を過ぎたら「参戦した」記録になる。 */
export const gigAttendance = sqliteTable(
  "gig_attendance",
  {
    gigId: text()
      .notNull()
      .references(() => gigs.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text({ enum: ["going", "interested"] }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.gigId, t.userId] }),
    index("gig_attendance_user_idx").on(t.userId),
  ],
);

/* ── 投稿 ───────────────────────────────────────────────── */

export const posts = sqliteTable(
  "posts",
  {
    id: id(),
    authorId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text({ enum: ["media", "riff"] }).notNull(),
    genre: genreRef().notNull(),
    caption: text().notNull().default(""),
    /** いま鳴っている曲 */
    trackTitle: text(),
    trackArtist: text(),
    gigId: text().references(() => gigs.id, { onDelete: "set null" }),
    commentsOff: integer({ mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
    editedAt: at(),
    /** モデレーターが非表示にした日時 */
    hiddenAt: at(),
  },
  (t) => [
    index("posts_created_idx").on(t.createdAt),
    index("posts_author_idx").on(t.authorId, t.createdAt),
    index("posts_genre_idx").on(t.genre, t.createdAt),
    index("posts_gig_idx").on(t.gigId),
  ],
);

const postRef = () =>
  text()
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" });

export const postMedia = sqliteTable(
  "post_media",
  {
    postId: postRef(),
    mediaId: mediaRef().notNull(),
    position: integer().notNull(),
    alt: text().notNull().default(""),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.mediaId] }),
    index("post_media_media_idx").on(t.mediaId),
  ],
);

export const riffs = sqliteTable(
  "riffs",
  {
    postId: text()
      .primaryKey()
      .references(() => posts.id, { onDelete: "cascade" }),
    mediaId: mediaRef().notNull(),
    part: text({
      enum: ["guitar", "bass", "drums", "vocal", "synth", "other"],
    }).notNull(),
    bpm: integer(),
    tuning: text(),
    /** 重ねた元のリフ。元が消えたら単独のリフとして残る。 */
    parentId: text().references((): AnySQLiteColumn => riffs.postId, {
      onDelete: "set null",
    }),
    /** 元のリフに対する頭のずれ。録音の遅延を打ち消す。 */
    offsetMs: integer().notNull().default(0),
    /** 重ねた段数。最初のリフが 1。 */
    depth: integer().notNull().default(1),
  },
  (t) => [index("riffs_parent_idx").on(t.parentId)],
);

export const postBands = sqliteTable(
  "post_bands",
  {
    postId: postRef(),
    bandId: text()
      .notNull()
      .references(() => bands.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.bandId] }),
    index("post_bands_band_idx").on(t.bandId),
  ],
);

export const postTags = sqliteTable(
  "post_tags",
  { postId: postRef(), tag: text().notNull() },
  (t) => [
    primaryKey({ columns: [t.postId, t.tag] }),
    index("post_tags_tag_idx").on(t.tag),
  ],
);

export const horns = sqliteTable(
  "horns",
  {
    postId: postRef(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    level: integer().notNull(),
    updatedAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.userId] }),
    index("horns_user_idx").on(t.userId),
    check("horns_level_range", sql`${t.level} between 1 and 11`),
  ],
);

export const comments = sqliteTable(
  "comments",
  {
    id: id(),
    postId: postRef(),
    authorId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    parentId: text().references((): AnySQLiteColumn => comments.id, {
      onDelete: "cascade",
    }),
    body: text().notNull(),
    createdAt: createdAt(),
    hiddenAt: at(),
  },
  (t) => [
    index("comments_post_idx").on(t.postId, t.createdAt),
    index("comments_parent_idx").on(t.parentId),
  ],
);

export const commentHorns = sqliteTable(
  "comment_horns",
  {
    commentId: text()
      .notNull()
      .references(() => comments.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.commentId, t.userId] })],
);

export const saves = sqliteTable(
  "saves",
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    postId: postRef(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.postId] }),
    index("saves_user_idx").on(t.userId, t.createdAt),
  ],
);

/* ── つながり ───────────────────────────────────────────── */

export const follows = sqliteTable(
  "follows",
  {
    followerId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    followeeId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text({ enum: ["accepted", "pending"] })
      .notNull()
      .default("accepted"),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.followerId, t.followeeId] }),
    index("follows_followee_idx").on(t.followeeId, t.status),
    check("follows_not_self", sql`${t.followerId} <> ${t.followeeId}`),
  ],
);

/** 好きなジャンル。並び順がプロフィールの出演順になる。 */
export const genreFollows = sqliteTable(
  "genre_follows",
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    genre: genreRef().notNull(),
    position: integer().notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.genre] }),
    index("genre_follows_genre_idx").on(t.genre),
  ],
);

export const bandFollows = sqliteTable(
  "band_follows",
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bandId: text()
      .notNull()
      .references(() => bands.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.bandId] }),
    index("band_follows_band_idx").on(t.bandId),
  ],
);

export const blocks = sqliteTable(
  "blocks",
  {
    blockerId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    blockedId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.blockerId, t.blockedId] }),
    index("blocks_blocked_idx").on(t.blockedId),
  ],
);

export const feedEq = sqliteTable("feed_eq", {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  levels: text({ mode: "json" }).$type<EqLevels>().notNull(),
  updatedAt: createdAt(),
});

export const vestPatches = sqliteTable(
  "vest_patches",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text({ enum: ["band", "genre", "gig"] }).notNull(),
    /** band.id / genre.slug / gig.id */
    refId: text().notNull(),
    shape: text({ enum: ["strip", "square", "round", "shield", "back"] })
      .notNull()
      .default("strip"),
    color: integer().notNull().default(0),
    /** ジャケット上の位置。どちらも 0〜1。 */
    x: real().notNull(),
    y: real().notNull(),
    rotation: real().notNull().default(0),
    scale: real().notNull().default(1),
    z: integer().notNull().default(0),
  },
  (t) => [index("vest_patches_user_idx").on(t.userId, t.z)],
);

/* ── ストーリー ─────────────────────────────────────────── */

export const stories = sqliteTable(
  "stories",
  {
    id: id(),
    authorId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    mediaId: mediaRef().notNull(),
    genre: genreRef().notNull(),
    caption: text().notNull().default(""),
    createdAt: createdAt(),
    expiresAt: at().notNull(),
  },
  (t) => [index("stories_author_idx").on(t.authorId, t.expiresAt)],
);

export const storyViews = sqliteTable(
  "story_views",
  {
    storyId: text()
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    viewerId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    level: integer(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.storyId, t.viewerId] }),
    check(
      "story_views_level_range",
      sql`${t.level} is null or ${t.level} between 1 and 11`,
    ),
  ],
);

/* ── メッセージと通知 ───────────────────────────────────── */

export const conversations = sqliteTable("conversations", {
  id: id(),
  title: text(),
  /** 1対1のとき、両者のIDを並べた一意キー。同じ相手との部屋が二つできない。 */
  directKey: text().unique(),
  createdAt: createdAt(),
  lastMessageAt: createdAt(),
});

export const conversationMembers = sqliteTable(
  "conversation_members",
  {
    conversationId: text()
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    lastReadAt: at(),
  },
  (t) => [
    primaryKey({ columns: [t.conversationId, t.userId] }),
    index("conversation_members_user_idx").on(t.userId),
  ],
);

export const messages = sqliteTable(
  "messages",
  {
    id: id(),
    conversationId: text()
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text().notNull().default(""),
    mediaId: mediaRef(),
    postId: text().references(() => posts.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    actorId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text({
      enum: [
        "horns",
        "comment",
        "reply",
        "mention",
        "follow",
        "follow_request",
        "follow_accepted",
        "layer",
      ],
    }).notNull(),
    postId: text().references(() => posts.id, { onDelete: "cascade" }),
    commentId: text().references(() => comments.id, { onDelete: "cascade" }),
    level: integer(),
    createdAt: createdAt(),
    readAt: at(),
  },
  (t) => [
    index("notifications_user_idx").on(t.userId, t.createdAt),
    // 同じ人の同じ投稿へのメロイックは、何度変えても通知1件にまとめる
    uniqueIndex("notifications_horns_once")
      .on(t.userId, t.actorId, t.postId)
      .where(sql`type = 'horns'`),
  ],
);

/* ── モデレーション ─────────────────────────────────────── */

export const reports = sqliteTable(
  "reports",
  {
    id: id(),
    reporterId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    targetType: text({ enum: ["post", "comment", "user"] }).notNull(),
    targetId: text().notNull(),
    reason: text({
      enum: [
        "not_metal",
        "wrong_genre",
        "hate",
        "harassment",
        "violence",
        "spam",
      ],
    }).notNull(),
    note: text().notNull().default(""),
    createdAt: createdAt(),
    resolvedAt: at(),
    resolvedById: text().references(() => user.id, { onDelete: "set null" }),
    resolution: text({ enum: ["hidden", "dismissed"] }),
  },
  (t) => [
    index("reports_open_idx").on(t.resolvedAt, t.createdAt),
    uniqueIndex("reports_once").on(t.reporterId, t.targetType, t.targetId),
  ],
);

/* Better Auth のアダプタが結合に使う */
export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));
export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));
export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));
