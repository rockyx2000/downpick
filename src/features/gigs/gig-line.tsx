import Link from "next/link";
import type { GigView } from "@/domain/types";
import { dateParts } from "@/lib/time";

/** ライブの日付。月は小さく、日は大きく。 */
export function GigDate({ iso, large }: { iso: string; large?: boolean }) {
  const { month, day, weekday } = dateParts(iso);
  return (
    <span className="tabular block shrink-0 text-center leading-none">
      <span className="block text-12 text-ink-2">{month}月</span>
      <span
        className={`voice my-0.5 block ${large ? "text-40" : "text-28"}`}
        style={{ fontStretch: "72%", fontWeight: 820 }}
      >
        {day}
      </span>
      <span className="block text-12 text-ink-2">{weekday}</span>
    </span>
  );
}

export function GigLine({ gig }: { gig: GigView }) {
  return (
    <Link
      href={`/gigs/${gig.id}`}
      className="-mx-2 flex items-center gap-4 rounded-control px-2 py-2.5 hover:bg-line"
    >
      <span className="w-9">
        <GigDate iso={gig.startsAt} />
      </span>
      <span className="min-w-0 leading-snug">
        <span className="block truncate font-bold text-15">{gig.title}</span>
        <span className="block truncate text-13 text-ink-2">
          {gig.bands.map((b) => b.name).join("、")}
        </span>
        <span className="block truncate text-13 text-ink-3">
          {gig.venue}({gig.area})
        </span>
      </span>
    </Link>
  );
}
