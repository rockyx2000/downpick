import Link from "next/link";
import { tokenize } from "@/domain/text";

/** 本文。#タグ と @ユーザー名 をリンクにする。改行はそのまま。 */
export function RichText({ text }: { text: string }) {
  let offset = 0;
  return tokenize(text).map((token) => {
    const key = offset;
    offset += token.value.length;
    if (token.type === "text") {
      return (
        <span key={key} className="whitespace-pre-wrap">
          {token.value}
        </span>
      );
    }
    const href =
      token.type === "tag"
        ? `/tags/${encodeURIComponent(token.tag)}`
        : `/u/${token.username}`;
    return (
      <Link
        key={key}
        href={href}
        // 名前の途中で折り返さず、丸ごと次の行へ送る
        className="inline-block font-bold decoration-1 underline-offset-4 hover:underline"
      >
        {token.value}
      </Link>
    );
  });
}
