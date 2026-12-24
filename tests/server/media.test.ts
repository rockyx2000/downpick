import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { db, HOUR, person, photo, tables } from "./helpers";

const { deleteMediaIfUnused, serveMedia, storeUpload, sweepMedia } =
  await import("@/server/services/media");
const { encodeWav, peaksOf } = await import("@/lib/audio");

const picture = (width: number, height: number) =>
  sharp({
    create: { width, height, channels: 3, background: { r: 90, g: 20, b: 20 } },
  });
const wav = (seconds: number) => {
  const samples = new Float32Array(8000 * seconds).map((_, i) =>
    Math.sin(i / 5),
  );
  return {
    data: Buffer.from(encodeWav(samples, 8000)),
    meta: { durationMs: seconds * 1000, peaks: peaksOf(samples) },
  };
};
const stored = () =>
  fs
    .readdirSync(process.env.UPLOAD_DIR as string, { recursive: true })
    .filter((f) => path.extname(String(f)) !== "");

describe("画像のアップロード", () => {
  test("大きすぎる画像は縮め、位置情報は捨て、向きは正す", async () => {
    const original = await picture(3000, 1500)
      .withExif({
        IFD0: { Copyright: "secret" },
        IFD3: { GPSLatitude: "35/1 39/1 0/1", GPSLatitudeRef: "N" },
      })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    expect((await sharp(original).metadata()).exif).toBeDefined();

    const view = await storeUpload(person(), original, null);
    expect(view).toMatchObject({ kind: "image", width: 1024, height: 2048 });
    expect(view.thumbhash).toBeTruthy();

    const response = await serveMedia(view.id, "full", undefined);
    const saved = Buffer.from(await response.arrayBuffer());
    const meta = await sharp(saved).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    expect(saved.includes("secret")).toBe(false);
  });

  test("拡張子ではなく中身で見分け、別物は断る", async () => {
    const me = person();
    const html = Buffer.from("<html><script>alert(1)</script></html>");
    await expect(storeUpload(me, html, null)).rejects.toThrow("対応して");
    await expect(storeUpload(me, Buffer.alloc(0), null)).rejects.toThrow("空");
    const png = await picture(40, 40).png().toBuffer();
    const broken = png.subarray(0, 60);
    await expect(storeUpload(me, broken, null)).rejects.toThrow("読み込めま");
  });
});

describe("音声のアップロード", () => {
  test("60秒までのリフを受け取る", async () => {
    const { data, meta } = wav(3);
    expect(await storeUpload(person(), data, meta)).toMatchObject({
      kind: "audio",
      durationMs: 3000,
    });
    const long = { ...meta, durationMs: 75_000 };
    await expect(storeUpload(person(), data, long)).rejects.toThrow("60秒");
    await expect(storeUpload(person(), data, null)).rejects.toThrow("長さ");
  });

  test("途中から読める", async () => {
    const { data, meta } = wav(1);
    const { id } = await storeUpload(person(), data, meta);
    const part = await serveMedia(id, "full", "bytes=4-11");
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe(
      `bytes 4-11/${data.byteLength}`,
    );
    const bytes = Buffer.from(await part.arrayBuffer());
    expect(bytes.equals(data.subarray(4, 12))).toBe(true);
    const tail = await serveMedia(id, "full", "bytes=-10");
    expect(tail.headers.get("content-length")).toBe("10");
    const beyond = await serveMedia(id, "full", "bytes=99999999-");
    expect(beyond.status).toBe(416);
  });
});

describe("片づけ", () => {
  test("使われている間は消えず、使われなくなるとファイルごと消える", async () => {
    const me = person();
    const data = await picture(50, 50).png().toBuffer();
    const { id } = await storeUpload(me, data, null);
    const before = stored().length;
    photo(me, { media: [{ id, alt: "" }] });
    await deleteMediaIfUnused([id]);
    expect(stored()).toHaveLength(before);
    db.delete(tables.posts).run();
    await deleteMediaIfUnused([id]);
    expect(stored()).toHaveLength(before - 2);
    await expect(serveMedia(id, "full", undefined)).rejects.toThrow();
  });

  test("投稿されなかったファイルは、1日待ってから片づける", async () => {
    const me = person();
    const data = await picture(50, 50).png().toBuffer();
    const { id } = await storeUpload(me, data, null);
    const kept = async () =>
      (await serveMedia(id, "full", undefined).catch(() => null)) !== null;
    await sweepMedia(Date.now() + 23 * HOUR);
    expect(await kept()).toBe(true);
    await sweepMedia(Date.now() + 25 * HOUR);
    expect(await kept()).toBe(false);
  });
});
