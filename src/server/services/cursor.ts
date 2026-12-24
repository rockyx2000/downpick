import { badRequest } from "../errors";

/** 時刻とIDの組。同じミリ秒の投稿があっても抜けや重複が出ない。 */
export type TimeCursor = { at: Date; id: string };

export const encodeTimeCursor = (row: { createdAt: Date; id: string }) =>
  `${row.createdAt.getTime().toString(36)}.${row.id}`;

export function decodeTimeCursor(cursor?: string): TimeCursor | null {
  if (!cursor) return null;
  const [at, id] = cursor.split(".");
  const time = Number.parseInt(at, 36);
  if (!Number.isSafeInteger(time) || !id) {
    throw badRequest("続きの位置が正しくありません。");
  }
  return { at: new Date(time), id };
}

/** limit + 1 件読んだ結果から、続きがあるかを決める。 */
export function toPage<R extends { createdAt: Date; id: string }>(
  rows: R[],
  limit: number,
): { rows: R[]; nextCursor: string | null } {
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    rows: page,
    nextCursor: rows.length > limit && last ? encodeTimeCursor(last) : null,
  };
}
