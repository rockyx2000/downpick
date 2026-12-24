const TZ = "Asia/Tokyo";

const parts = (date: Date) => {
  const p = new Intl.DateTimeFormat("ja-JP", {
    timeZone: TZ,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => p.find((x) => x.type === type)?.value ?? "";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    weekday: get("weekday"),
    time: `${get("hour")}:${get("minute")}`,
  };
};

/** 「3分」「5時間」「2日」。1週間を過ぎたら日付にする。 */
export function timeAgo(iso: string, now = Date.now()): string {
  const date = new Date(iso);
  const sec = Math.max(0, Math.round((now - date.getTime()) / 1000));
  if (sec < 60) return "いま";
  if (sec < 3600) return `${Math.floor(sec / 60)}分前`;
  if (sec < 86_400) return `${Math.floor(sec / 3600)}時間前`;
  if (sec < 604_800) return `${Math.floor(sec / 86_400)}日前`;
  return formatDate(iso, now);
}

/** 今年なら「5月3日」、別の年なら「2025年5月3日」。 */
export function formatDate(iso: string, now = Date.now()): string {
  const d = parts(new Date(iso));
  const sameYear = d.year === parts(new Date(now)).year;
  return `${sameYear ? "" : `${d.year}年`}${d.month}月${d.day}日`;
}

export function formatDateTime(iso: string): string {
  const d = parts(new Date(iso));
  return `${d.year}年${d.month}月${d.day}日(${d.weekday}) ${d.time}`;
}

export const formatClock = (iso: string): string => parts(new Date(iso)).time;

export function dateParts(iso: string) {
  return parts(new Date(iso));
}

/** datetime-local の値(東京時間として扱う)を Date にする。 */
export const fromTokyoInput = (value: string): Date =>
  new Date(`${value.length === 16 ? `${value}:00` : value}+09:00`);

/** 0:07 / 1:02 */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** 1,204 / 1.2万 */
export function formatCount(n: number): string {
  if (n < 10_000) return n.toLocaleString("ja-JP");
  return `${(n / 10_000).toFixed(n < 100_000 ? 1 : 0).replace(/\.0$/, "")}万`;
}
