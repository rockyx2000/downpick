import { formatDateTime, timeAgo } from "@/lib/time";

/** 「3分前」。サーバーと画面で数秒ずれるのは正常なので、差分の警告は止める。 */
export function TimeAgo({
  iso,
  className,
}: {
  iso: string;
  className?: string;
}) {
  return (
    <time
      dateTime={iso}
      title={formatDateTime(iso)}
      className={className}
      suppressHydrationWarning
    >
      {timeAgo(iso)}
    </time>
  );
}
