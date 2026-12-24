"use client";

import { useEffect } from "react";
import { Button } from "./button";

/** 画面が描けなかったとき。まずその場でやり直せるようにする。 */
export function Broken({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest =
    error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <div className="mx-auto max-w-md px-6 py-20 text-center">
      <h1 className="font-extrabold text-28">音が途切れました</h1>
      <p className="mt-2 text-ink-2">
        この画面を表示できませんでした。もう一度読み込んでください。続くときは、サーバーを動かしているターミナルにくわしい記録が出ています。
      </p>
      {digest && <p className="mt-2 text-12 text-ink-3">記録番号 {digest}</p>}
      <Button className="mt-6" onClick={retry}>
        もう一度読み込む
      </Button>
    </div>
  );
}
