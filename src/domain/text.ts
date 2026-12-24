/** 本文から #タグ と @ユーザー名 を取り出す。表示側と保存側で同じ規則を使う。 */
const TAG = /(^|[\s、。!?!?「」()()])[##]([\p{L}\p{N}_ー]{1,40})/gu;
const MENTION = /(^|[\s、。!?!?「」()()])@([a-z0-9_]{3,24})/gi;

const collect = (text: string, pattern: RegExp): string[] => [
  ...new Set(
    [...text.matchAll(pattern)].map((m) =>
      m[2].normalize("NFKC").toLowerCase(),
    ),
  ),
];

export const extractTags = (text: string): string[] =>
  collect(text, TAG).slice(0, 15);
export const extractMentions = (text: string): string[] =>
  collect(text, MENTION).slice(0, 15);

export type TextToken =
  | { type: "text"; value: string }
  | { type: "tag"; value: string; tag: string }
  | { type: "mention"; value: string; username: string };

const TOKEN =
  /(^|[\s、。!?!?「」()()])([##][\p{L}\p{N}_ー]{1,40}|@[a-z0-9_]{3,24})/giu;

export function tokenize(text: string): TextToken[] {
  const tokens: TextToken[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const start = match.index + match[1].length;
    if (start > last)
      tokens.push({ type: "text", value: text.slice(last, start) });
    const value = match[2];
    const body = value.slice(1).normalize("NFKC").toLowerCase();
    tokens.push(
      value.startsWith("@")
        ? { type: "mention", value, username: body }
        : { type: "tag", value, tag: body },
    );
    last = start + value.length;
  }
  if (last < text.length)
    tokens.push({ type: "text", value: text.slice(last) });
  return tokens;
}
