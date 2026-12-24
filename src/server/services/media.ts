import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { eq, lt, type SQL, sql } from "drizzle-orm";
import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";
import { rgbaToThumbHash } from "thumbhash";
import { PEAK_COUNT, RIFF_MAX_MS } from "@/domain/riffs";
import type { MediaView, Viewer } from "@/domain/types";
import { newId } from "@/lib/id";
import { db } from "../db";
import { media, stories } from "../db/schema";
import { AppError, badRequest, notFound } from "../errors";
import { convertHeic, isHeic } from "./heic";
import { toMediaView } from "./refs";

const MB = 1024 * 1024;
export const MAX_IMAGE_BYTES = 30 * MB;
export const MAX_AV_BYTES = 120 * MB;
const FULL_EDGE = 2048;
const THUMB_EDGE = 640;

export const uploadRoot = (): string =>
  process.env.UPLOAD_DIR ?? path.join(process.cwd(), "data", "uploads");
/** ビルドが置き場所をたどって、プロジェクト全体を成果物に含めてしまうのを防ぐ。 */
const inUploads = (relative: string): string =>
  path.join(/*turbopackIgnore: true*/ uploadRoot(), relative);

const AUDIO: Record<string, string> = {
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/vnd.wave": "wav",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
  "audio/flac": "flac",
  "audio/x-flac": "flac",
  "audio/webm": "webm",
};
const VIDEO: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "video/matroska": "webm",
  "video/x-matroska": "webm",
};

/** 1フォルダにファイルが集まりすぎないよう、IDの頭2文字で分ける。 */
const locate = (id: string, name: string) => path.join(id.slice(0, 2), name);

async function save(relative: string, data: Buffer | Uint8Array) {
  const target = inUploads(relative);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, data);
}

/** 読み込み中に出す、ごく小さなぼかし画像。 */
async function toThumbhash(input: Buffer): Promise<string> {
  const { data, info } = await sharp(input)
    .resize(100, 100, { fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return Buffer.from(rgbaToThumbHash(info.width, info.height, data)).toString(
    "base64",
  );
}

/**
 * 画像は必ず作り直して保存する。向きを正し、GPSなどのメタデータを捨て、
 * 画像のふりをした別物もここで弾かれる。(ADR 0016)
 */
async function storeImage(ownerId: string, original: Buffer) {
  const id = newId();
  const file = locate(id, `${id}.webp`);
  const thumb = locate(id, `${id}.s.webp`);
  const pipeline = sharp(original, {
    limitInputPixels: 80_000_000,
    failOn: "error",
  }).rotate();
  const { data, info } = await pipeline
    .clone()
    .resize(FULL_EDGE, FULL_EDGE, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer({ resolveWithObject: true });
  const small = await sharp(data)
    .resize(THUMB_EDGE, THUMB_EDGE, {
      fit: "outside",
      withoutEnlargement: true,
    })
    .webp({ quality: 78 })
    .toBuffer();
  await Promise.all([save(file, data), save(thumb, small)]);
  return db
    .insert(media)
    .values({
      id,
      ownerId,
      kind: "image",
      file,
      thumb,
      mime: "image/webp",
      bytes: data.byteLength,
      width: info.width,
      height: info.height,
      thumbhash: await toThumbhash(data),
    })
    .returning()
    .get();
}

export type AvMeta = {
  durationMs: number;
  width?: number;
  height?: number;
  peaks?: number[];
};

async function storeAv(
  ownerId: string,
  kind: "audio" | "video",
  mime: string,
  extension: string,
  data: Buffer,
  meta: AvMeta,
) {
  const id = newId();
  const file = locate(id, `${id}.${extension}`);
  await save(file, data);
  return db
    .insert(media)
    .values({
      id,
      ownerId,
      kind,
      file,
      mime,
      bytes: data.byteLength,
      durationMs: meta.durationMs,
      width: meta.width,
      height: meta.height,
      peaks: meta.peaks,
    })
    .returning()
    .get();
}

function checkAvMeta(kind: "audio" | "video", meta: AvMeta | null): AvMeta {
  if (!meta || !Number.isFinite(meta.durationMs) || meta.durationMs <= 0) {
    throw badRequest("長さを読み取れませんでした。別の形式で試してください。");
  }
  if (kind === "video") return meta;
  if (meta.durationMs > RIFF_MAX_MS + 500) {
    throw badRequest("リフは60秒までです。切り出してから選んでください。");
  }
  const peaks = meta.peaks ?? [];
  const valid =
    peaks.length === PEAK_COUNT &&
    peaks.every((p) => Number.isInteger(p) && p >= 0 && p <= 100);
  if (!valid) throw badRequest("波形を読み取れませんでした。");
  return meta;
}

/** 拡張子や申告された種類は信用せず、中身を見て種類を決める。 */
export async function storeUpload(
  viewer: Pick<Viewer, "id">,
  data: Buffer,
  meta: AvMeta | null,
): Promise<MediaView> {
  if (data.byteLength === 0) throw badRequest("ファイルが空です。");
  sweepNowAndThen();
  const type = await fileTypeFromBuffer(data);
  const mime = type?.mime ?? "";

  if (isHeic(mime)) {
    return toMediaView(await storeImage(viewer.id, await convertHeic(data)));
  }
  if (mime.startsWith("image/")) {
    if (data.byteLength > MAX_IMAGE_BYTES) {
      throw new AppError(413, "画像は30MBまでです。");
    }
    try {
      return toMediaView(await storeImage(viewer.id, data));
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw badRequest(
        "画像を読み込めませんでした。壊れているかもしれません。",
      );
    }
  }
  if (data.byteLength > MAX_AV_BYTES) {
    throw new AppError(413, "動画と音声は120MBまでです。");
  }
  // 音声だけの WebM / MP4 は、入れ物の種類が video と判定されることがある
  const looksAudioOnly = meta !== null && meta.peaks !== undefined;
  if (mime in AUDIO || (looksAudioOnly && mime in VIDEO)) {
    const extension = AUDIO[mime] ?? VIDEO[mime];
    return toMediaView(
      await storeAv(
        viewer.id,
        "audio",
        mime.replace(/^video\//, "audio/"),
        extension,
        data,
        checkAvMeta("audio", meta),
      ),
    );
  }
  if (mime in VIDEO) {
    return toMediaView(
      await storeAv(
        viewer.id,
        "video",
        mime,
        VIDEO[mime],
        data,
        checkAvMeta("video", meta),
      ),
    );
  }
  throw new AppError(
    415,
    "この形式には対応していません。JPEG、PNG、WebP、HEIC、MP4、MOV、WAV、MP3、M4A などを選んでください。",
  );
}

const parseRange = (header: string, size: number) => {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (match[1] === "" && match[2] === "")) return null;
  const start = match[1] === "" ? size - Number(match[2]) : Number(match[1]);
  const end = match[1] === "" || match[2] === "" ? size - 1 : Number(match[2]);
  if (start < 0 || start > end || start >= size) return null;
  return { start, end: Math.min(end, size - 1) };
};

/** 動画と音声の頭出しができるよう、Range に応える。 */
export async function serveMedia(
  id: string,
  variant: "full" | "thumb",
  rangeHeader: string | undefined,
): Promise<Response> {
  const row = db.select().from(media).where(eq(media.id, id)).get();
  if (!row) throw notFound("ファイル");
  const relative = variant === "thumb" ? (row.thumb ?? row.file) : row.file;
  const target = inUploads(relative);
  const stat = await fs.stat(target).catch(() => null);
  if (!stat) throw notFound("ファイル");
  const headers = new Headers({
    "content-type": row.mime,
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=31536000, immutable",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; sandbox",
  });
  const stream = (range?: { start: number; end: number }) =>
    Readable.toWeb(createReadStream(target, range)) as ReadableStream;
  if (rangeHeader) {
    const range = parseRange(rangeHeader, stat.size);
    if (!range) {
      headers.set("content-range", `bytes */${stat.size}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set(
      "content-range",
      `bytes ${range.start}-${range.end}/${stat.size}`,
    );
    headers.set("content-length", String(range.end - range.start + 1));
    return new Response(stream(range), { status: 206, headers });
  }
  headers.set("content-length", String(stat.size));
  return new Response(stream(), { headers });
}

/** ファイルを使っている場所の一覧。使う場所を増やしたら、必ずここにも足す。 */
const isUsed = (id: string | SQL): SQL => sql`(
  exists (select 1 from post_media where media_id = ${id})
  or exists (select 1 from riffs where media_id = ${id})
  or exists (select 1 from stories where media_id = ${id})
  or exists (select 1 from messages where media_id = ${id})
  or exists (select 1 from gigs where poster_id = ${id})
  or exists (select 1 from "user" where image = ${id})
)`;

/** どこからも参照されなくなったファイルを消す。 */
export async function deleteMediaIfUnused(
  ids: readonly string[],
): Promise<void> {
  for (const id of new Set(ids)) {
    const found = db.get<{ used: number }>(sql`select ${isUsed(id)} as used`);
    if (found?.used) continue;
    const row = db.delete(media).where(eq(media.id, id)).returning().get();
    if (!row) continue;
    await Promise.all(
      [row.file, row.thumb].flatMap((f) =>
        f ? [fs.rm(inUploads(f), { force: true })] : [],
      ),
    );
  }
}

const HOUR = 3_600_000;
const ABANDONED_AFTER = 24 * HOUR;

/**
 * 期限の切れたストーリーと、選んだだけで投稿されなかったファイルを片づける。
 * 書きかけの投稿を巻き込まないよう、アップロードから1日は待つ。(ADR 0016)
 */
export async function sweepMedia(now = Date.now()): Promise<void> {
  db.delete(stories)
    .where(lt(stories.expiresAt, new Date(now)))
    .run();
  const abandoned = db.all<{ id: string }>(
    sql`select id from media where created_at < ${now - ABANDONED_AFTER} and not ${isUsed(sql`media.id`)} limit 200`,
  );
  await deleteMediaIfUnused(abandoned.map((r) => r.id));
}

let lastSweep = 0;
/** 専用の常駐処理は持たず、アップロードのついでに1時間に1回だけ動かす。 */
function sweepNowAndThen(): void {
  const now = Date.now();
  if (now - lastSweep < HOUR) return;
  lastSweep = now;
  sweepMedia(now).catch((error) => console.error("片づけに失敗:", error));
}
