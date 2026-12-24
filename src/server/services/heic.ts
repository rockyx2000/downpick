import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { AppError } from "../errors";

const run = promisify(execFile);

export const isHeic = (mime: string): boolean =>
  /^image\/hei[cf](-sequence)?$/.test(mime);

/**
 * 配布版の sharp は HEIC を読めない。macOS なら標準の sips で JPEG にできる。
 * それ以外の環境では、変換してから選んでもらう。(ADR 0016)
 */
export async function convertHeic(data: Buffer): Promise<Buffer> {
  if (process.platform !== "darwin") {
    throw new AppError(
      415,
      "HEIC はこの環境では開けません。JPEG に変換してから選んでください。",
    );
  }
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "downpick-"));
  try {
    const input = path.join(dir, "in.heic");
    const output = path.join(dir, "out.jpg");
    await fs.writeFile(input, data);
    await run(
      "/usr/bin/sips",
      [
        "-s",
        "format",
        "jpeg",
        "-s",
        "formatOptions",
        "92",
        input,
        "--out",
        output,
      ],
      { timeout: 30_000 },
    );
    return await fs.readFile(output);
  } catch {
    throw new AppError(400, "HEIC の画像を読み込めませんでした。");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
