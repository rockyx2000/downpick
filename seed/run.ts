import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { rgbaToThumbHash } from "thumbhash";
import { eqFromGenres, FLAT_EQ } from "@/domain/eq";
import { GENRES, getGenre, soundSimilarity } from "@/domain/genres";
import { extractMentions, extractTags } from "@/domain/text";
import { newId } from "@/lib/id";
import { fromTokyoInput } from "@/lib/time";
import { db, tables as t } from "@/server/db";
import { bandIdsByNames, createBand } from "@/server/services/bands";
import { uploadRoot } from "@/server/services/media";
import { FICTIONAL_BANDS, GIGS } from "./gigs";
import { DEMO_USER, PEOPLE } from "./people";
import { PHOTO_ALT } from "./photos";
import { POSTS } from "./posts";
import { CONVERSATIONS, STORIES } from "./talk";
import { ATTENDED, GOING, VESTS } from "./vests";

const HOUR = 3_600_000;
const ROOT = path.join(process.cwd(), "seed");

/** 毎回同じ並びになる乱数。デモの見た目を固定するため。 */
function randomizer(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const must = <T>(value: T | undefined, what: string): T => {
  if (value === undefined)
    throw new Error(`シードの参照が切れています: ${what}`);
  return value;
};

async function importImage(file: string, ownerId: string): Promise<string> {
  const id = newId();
  const dir = id.slice(0, 2);
  const source = await fs.readFile(path.join(ROOT, file));
  const { width, height } = await sharp(source).metadata();
  const small = sharp(source).resize(640, 640, {
    fit: "outside",
    withoutEnlargement: true,
  });
  const tiny = await sharp(source)
    .resize(100, 100, { fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  await fs.mkdir(path.join(uploadRoot(), dir), { recursive: true });
  const name = path.join(dir, `${id}.webp`);
  const thumb = path.join(dir, `${id}.s.webp`);
  await Promise.all([
    fs.writeFile(path.join(uploadRoot(), name), source),
    small.webp({ quality: 78 }).toFile(path.join(uploadRoot(), thumb)),
  ]);
  db.insert(t.media)
    .values({
      id,
      ownerId,
      kind: "image",
      file: name,
      thumb,
      mime: "image/webp",
      bytes: source.byteLength,
      width,
      height,
      thumbhash: Buffer.from(
        rgbaToThumbHash(tiny.info.width, tiny.info.height, tiny.data),
      ).toString("base64"),
    })
    .run();
  return id;
}

type RiffMeta = Record<
  string,
  { durationMs: number; bpm: number | null; peaks: number[] }
>;

async function importRiff(name: string, ownerId: string, meta: RiffMeta) {
  const id = newId();
  const dir = id.slice(0, 2);
  const source = await fs.readFile(path.join(ROOT, "audio", `${name}.m4a`));
  await fs.mkdir(path.join(uploadRoot(), dir), { recursive: true });
  const file = path.join(dir, `${id}.m4a`);
  await fs.writeFile(path.join(uploadRoot(), file), source);
  const { durationMs, peaks } = must(meta[name], `音源 ${name}`);
  db.insert(t.media)
    .values({
      id,
      ownerId,
      kind: "audio",
      file,
      mime: "audio/mp4",
      bytes: source.byteLength,
      durationMs,
      peaks,
    })
    .run();
  return id;
}

/** 空のデータベースに、デモの住人と投稿を入れる。 */
export async function seed(password: string, now = Date.now()): Promise<void> {
  const random = randomizer(11);
  const ago = (hours: number) => new Date(now - hours * HOUR);
  const meta: RiffMeta = JSON.parse(
    await fs.readFile(path.join(ROOT, "audio", "riffs.json"), "utf8"),
  );

  // バンド。実在のバンドはジャンルの解説に載せたものだけを、名前とジャンルの事実として登録する
  const genresByBand = new Map<string, string[]>();
  for (const genre of GENRES) {
    for (const name of genre.bands) {
      const list = genresByBand.get(name) ?? [];
      if (list.length < 3) list.push(genre.slug);
      genresByBand.set(name, list);
    }
  }
  for (const [name, genres] of genresByBand) createBand(null, { name, genres });
  for (const [name, genres] of Object.entries(FICTIONAL_BANDS)) {
    createBand(null, { name, genres, isFictional: true });
  }
  const bandIds = bandIdsByNames([
    ...genresByBand.keys(),
    ...Object.keys(FICTIONAL_BANDS),
  ]);
  const bandId = (name: string) => must(bandIds.get(name), `バンド ${name}`);

  // 住人
  const hash = await hashPassword(password);
  const ids = new Map<string, string>();
  for (const [i, person] of PEOPLE.entries()) {
    const id = newId();
    ids.set(person.username, id);
    const createdAt = ago(24 * (400 - i * 9));
    db.insert(t.user)
      .values({
        id,
        name: person.name,
        email: `${person.username}@demo.invalid`,
        emailVerified: true,
        username: person.username,
        displayUsername: person.username,
        bio: person.bio,
        location: person.location,
        isPrivate: person.isPrivate ?? false,
        role: person.isModerator ? "moderator" : "member",
        createdAt,
        updatedAt: createdAt,
      })
      .run();
    db.insert(t.account)
      .values({
        id: newId(),
        accountId: id,
        providerId: "credential",
        userId: id,
        password: hash,
      })
      .run();
    db.insert(t.genreFollows)
      .values(
        person.genres.map((genre, position) => ({
          userId: id,
          genre: getGenre(genre).slug,
          position,
        })),
      )
      .run();
    db.insert(t.feedEq)
      .values({
        userId: id,
        levels: { ...FLAT_EQ, ...eqFromGenres(person.genres), ...person.eq },
      })
      .run();
    db.insert(t.bandFollows)
      .values(
        person.bands.map((name, k) => ({
          userId: id,
          bandId: bandId(name),
          createdAt: ago(24 * (60 - k)),
        })),
      )
      .run();
  }
  const uid = (username: string) =>
    must(ids.get(username), `ユーザー ${username}`);
  await Promise.all(
    PEOPLE.map(async (person) => {
      const image = await importImage(
        `avatars/${person.avatar}.webp`,
        uid(person.username),
      );
      db.update(t.user)
        .set({ image })
        .where(eq(t.user.id, uid(person.username)))
        .run();
    }),
  );

  // フォロー。音が近い人ほどつながりやすい
  const near = (a: string[], b: string[]) =>
    Math.max(
      ...a.flatMap((x) =>
        b.map((y) => soundSimilarity(getGenre(x).sound, getGenre(y).sound)),
      ),
    );
  const following = new Map<string, Set<string>>();
  for (const a of PEOPLE) {
    const set = new Set<string>();
    for (const b of PEOPLE) {
      if (a === b) continue;
      const base = near(a.genres, b.genres) ** 3 * 0.62;
      const boost = b.username === "chikashitsu11" ? 0.25 : 0;
      if (random() < base + boost) set.add(b.username);
    }
    following.set(a.username, set);
  }
  // デモユーザーの見える景色は、手で決める
  following.set(
    DEMO_USER,
    new Set([
      "yui_afterglow",
      "nao_lowtune",
      "kamisori_ryo",
      "doom_ramen",
      "patch_sachiko",
      "gan_drums",
      "tama_and_fuzz",
      "mizuki_scream",
      "yuzu_kawaii",
      "chikashitsu11",
      "rinkai_tekkosai",
      "mori_no_oku",
      "numetal_papa",
      "lea_nordlys",
      "komeko_k",
    ]),
  );
  for (const [a, set] of following) {
    for (const b of set) {
      db.insert(t.follows)
        .values({
          followerId: uid(a),
          followeeId: uid(b),
          status: "accepted",
          createdAt: ago(24 * (5 + random() * 200)),
        })
        .run();
    }
  }

  // ライブ
  const gigIds = new Map<string, string>();
  for (const gig of GIGS) {
    const posterId = gig.poster
      ? await importImage(`posters/${gig.poster}.webp`, uid(gig.by))
      : null;
    const id = newId();
    gigIds.set(gig.key, id);
    db.insert(t.gigs)
      .values({
        id,
        title: gig.title,
        venue: gig.venue,
        area: gig.area,
        doorsAt: fromTokyoInput(gig.doors),
        startsAt: fromTokyoInput(gig.starts),
        price: gig.price,
        about: gig.about,
        posterId,
        createdById: uid(gig.by),
      })
      .run();
    db.insert(t.gigBands)
      .values(
        gig.bands.map((name, position) => ({
          gigId: id,
          bandId: bandId(name),
          position,
        })),
      )
      .run();
    const going = [...(ATTENDED[gig.key] ?? []), ...(GOING[gig.key] ?? [])];
    db.insert(t.gigAttendance)
      .values([
        ...going.map((name) => ({
          gigId: id,
          userId: uid(name),
          status: "going" as const,
        })),
        ...PEOPLE.filter(
          (p) =>
            GOING[gig.key] &&
            p.username !== DEMO_USER &&
            !going.includes(p.username) &&
            random() < 0.22,
        ).map((p) => ({
          gigId: id,
          userId: uid(p.username),
          status: "interested" as const,
        })),
      ])
      .run();
  }
  const gigId = (key: string) => must(gigIds.get(key), `ライブ ${key}`);

  // 投稿。重ねる元が先に入るよう、古い順に作る
  const postIds = new Map<string, string>();
  const depths = new Map<string, number>();
  const notify = (row: typeof t.notifications.$inferInsert) => {
    if (row.userId === row.actorId) return;
    const age = now - (row.createdAt?.getTime() ?? now);
    db.insert(t.notifications)
      .values({ ...row, readAt: age > 6 * HOUR ? row.createdAt : null })
      .onConflictDoNothing()
      .run();
  };
  for (const post of [...POSTS].sort((a, b) => b.ago - a.ago)) {
    const id = newId();
    const authorId = uid(post.by);
    const createdAt = ago(post.ago);
    const images = await Promise.all(
      (post.photos ?? []).map(async (name) => ({
        mediaId: await importImage(`photos/${name}.webp`, authorId),
        alt: must(PHOTO_ALT[name], `写真の説明 ${name}`),
      })),
    );
    db.insert(t.posts)
      .values({
        id,
        authorId,
        kind: post.riff ? "riff" : "media",
        genre: getGenre(post.genre).slug,
        caption: post.text,
        trackTitle: post.track?.[0],
        trackArtist: post.track?.[1],
        gigId: post.gig ? gigId(post.gig) : null,
        createdAt,
      })
      .run();
    if (post.key) postIds.set(post.key, id);
    if (images.length > 0) {
      db.insert(t.postMedia)
        .values(images.map((m, position) => ({ postId: id, position, ...m })))
        .run();
    }
    if (post.riff) {
      const { audio, part, tuning, over } = post.riff;
      const parentId = over ? must(postIds.get(over), `リフ ${over}`) : null;
      const depth = parentId ? must(depths.get(parentId), over ?? "") + 1 : 1;
      depths.set(id, depth);
      db.insert(t.riffs)
        .values({
          postId: id,
          mediaId: await importRiff(audio, authorId, meta),
          part,
          tuning: tuning ?? null,
          bpm: meta[audio].bpm,
          parentId,
          depth,
        })
        .run();
      if (over) {
        const parent = must(
          POSTS.find((p) => p.key === over),
          over,
        );
        notify({
          userId: uid(parent.by),
          actorId: authorId,
          type: "layer",
          postId: id,
          createdAt,
        });
      }
    }
    if (post.bands?.length) {
      db.insert(t.postBands)
        .values(
          post.bands.map((name) => ({ postId: id, bandId: bandId(name) })),
        )
        .run();
    }
    const tags = extractTags(post.text);
    if (tags.length > 0) {
      db.insert(t.postTags)
        .values(tags.map((tag) => ({ postId: id, tag })))
        .run();
    }
    for (const name of extractMentions(post.text)) {
      notify({
        userId: uid(name),
        actorId: authorId,
        type: "mention",
        postId: id,
        createdAt,
      });
    }

    // メロイック。好みに近い投稿ほど、押す人が増えて目盛りも上がる
    const genre = getGenre(post.genre);
    for (const p of PEOPLE) {
      if (p.username === post.by || p.isPrivate) continue;
      const taste = Math.max(
        ...p.genres.map((g) => soundSimilarity(genre.sound, getGenre(g).sound)),
      );
      const friend = following.get(p.username)?.has(post.by) ? 0.3 : 0;
      if (random() > taste ** 4 * 0.6 + friend) continue;
      if (p.username === DEMO_USER && random() < 0.55) continue;
      const level = Math.min(
        11,
        Math.max(1, Math.round(2 + taste ** 3 * 6 + random() * 5)),
      );
      const at = ago(post.ago * (0.15 + random() * 0.8));
      db.insert(t.horns)
        .values({ postId: id, userId: uid(p.username), level, updatedAt: at })
        .run();
      notify({
        userId: authorId,
        actorId: uid(p.username),
        type: "horns",
        postId: id,
        level,
        createdAt: at,
      });
    }

    const commentIds: string[] = [];
    for (const [k, [by, body, replyTo]] of (post.comments ?? []).entries()) {
      const commentId = newId();
      commentIds.push(commentId);
      const share = (k + 1) / ((post.comments?.length ?? 1) + 1);
      const at = ago(post.ago * (1 - share * 0.8));
      db.insert(t.comments)
        .values({
          id: commentId,
          postId: id,
          authorId: uid(by),
          body,
          parentId: replyTo === undefined ? null : commentIds[replyTo],
          createdAt: at,
        })
        .run();
      const target =
        replyTo === undefined
          ? post.by
          : must(post.comments?.[replyTo], "返信先")[0];
      notify({
        userId: uid(target),
        actorId: uid(by),
        type: replyTo === undefined ? "comment" : "reply",
        postId: id,
        commentId,
        createdAt: at,
      });
      for (const p of PEOPLE) {
        if (p.username === by || random() > 0.12) continue;
        db.insert(t.commentHorns)
          .values({ commentId, userId: uid(p.username) })
          .run();
      }
    }
    if (post.by !== DEMO_USER && random() < 0.14) {
      db.insert(t.saves)
        .values({
          userId: uid(DEMO_USER),
          postId: id,
          createdAt: ago(post.ago * 0.4),
        })
        .run();
    }
  }
  for (const [i, name] of [
    "takt_prog",
    "emi_overclock",
    "jun_osdm",
  ].entries()) {
    db.insert(t.follows)
      .values({ followerId: uid(name), followeeId: uid(DEMO_USER) })
      .onConflictDoNothing()
      .run();
    notify({
      userId: uid(DEMO_USER),
      actorId: uid(name),
      type: "follow",
      createdAt: ago(2 + i * 9),
    });
  }

  // ストーリー
  const festival = must(
    GIGS.find((g) => g.key === "tekkosai27"),
    "鉄鋼祭",
  );
  const daysLeft = Math.max(
    0,
    Math.ceil((fromTokyoInput(festival.starts).getTime() - now) / (24 * HOUR)),
  );
  for (const story of STORIES) {
    const id = newId();
    db.insert(t.stories)
      .values({
        id,
        authorId: uid(story.by),
        mediaId: await importImage(
          `stories/${story.image}.webp`,
          uid(story.by),
        ),
        genre: getGenre(story.genre).slug,
        caption: (story.text ?? "").replace("{tekkosai}", String(daysLeft)),
        createdAt: ago(story.at),
        expiresAt: ago(story.at - 24),
      })
      .run();
    for (const p of PEOPLE) {
      if (p.username === story.by || p.username === DEMO_USER) continue;
      if (random() > 0.4) continue;
      db.insert(t.storyViews)
        .values({
          storyId: id,
          viewerId: uid(p.username),
          level: random() < 0.5 ? 3 + Math.floor(random() * 9) : null,
        })
        .run();
    }
  }

  // メッセージ
  for (const talk of CONVERSATIONS) {
    const members = [DEMO_USER, ...talk.with].map(uid);
    const last = must(talk.lines.at(-1), "会話の最後");
    const room = db
      .insert(t.conversations)
      .values({
        title: talk.title,
        directKey: talk.title ? null : [...members].sort().join(":"),
        lastMessageAt: ago(last.at),
        createdAt: ago(talk.lines[0].at),
      })
      .returning()
      .get();
    const firstUnread = talk.lines[talk.lines.length - (talk.unread ?? 0)];
    db.insert(t.conversationMembers)
      .values(
        members.map((userId, k) => ({
          conversationId: room.id,
          userId,
          lastReadAt:
            k === 0 && firstUnread
              ? new Date(ago(firstUnread.at).getTime() - 1)
              : new Date(now),
        })),
      )
      .run();
    db.insert(t.messages)
      .values(
        talk.lines.map((line) => ({
          conversationId: room.id,
          senderId: uid(line.by),
          body: line.text ?? "",
          postId: line.post
            ? must(postIds.get(line.post), `投稿 ${line.post}`)
            : null,
          createdAt: ago(line.at),
        })),
      )
      .run();
  }

  // パッチGジャン
  for (const [username, patches] of Object.entries(VESTS)) {
    db.insert(t.vestPatches)
      .values(
        patches.map(({ ref, ...patch }, z) => ({
          ...patch,
          userId: uid(username),
          refId:
            patch.kind === "band"
              ? bandId(ref)
              : patch.kind === "gig"
                ? gigId(ref)
                : getGenre(ref).slug,
          z,
        })),
      )
      .run();
  }

  // 運営の画面を試すための通報
  const reported = (text: string) =>
    must(
      db
        .select({ id: t.posts.id, caption: t.posts.caption })
        .from(t.posts)
        .all()
        .find((p) => p.caption.startsWith(text)),
      `通報する投稿 ${text}`,
    ).id;
  db.insert(t.reports)
    .values([
      {
        reporterId: uid("thall_watch"),
        targetType: "post",
        targetId: reported("本日のまかない"),
        reason: "not_metal",
        note: "ラーメンの写真です。おいしそうですが。",
        createdAt: ago(0.4),
      },
      {
        reporterId: uid("takt_prog"),
        targetType: "post",
        targetId: reported("友だちの家のシロさん"),
        reason: "wrong_genre",
        note: "この猫はドゥームだと思います。",
        createdAt: ago(30),
      },
    ])
    .run();
}
