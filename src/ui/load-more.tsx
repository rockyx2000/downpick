"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "./button";

/** 一覧の終わりが近づいたら続きを読む。失敗したときは押して読み直せる。 */
export function LoadMore({
  hasMore,
  busy,
  failed,
  onMore,
}: {
  hasMore: boolean;
  busy: boolean;
  failed: boolean;
  onMore: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(onMore);
  useEffect(() => {
    latest.current = onMore;
  });
  useEffect(() => {
    if (!ref.current || !hasMore || busy || failed) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && latest.current(),
      { rootMargin: "900px 0px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [hasMore, busy, failed]);
  if (!hasMore) return null;
  return (
    <div ref={ref} className="grid h-24 place-items-center">
      {failed ? (
        <Button variant="outline" size="sm" onClick={onMore}>
          続きを読み込む
        </Button>
      ) : (
        <LoaderCircle
          aria-label="読み込み中"
          className="animate-spin text-ink-3"
        />
      )}
    </div>
  );
}
