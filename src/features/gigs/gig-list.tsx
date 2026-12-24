import type { GigView } from "@/domain/types";
import { dateParts } from "@/lib/time";
import { GigLine } from "./gig-line";

/** 参戦記録。ツアーTシャツの背中のように、年ごとに並べる。 */
export function GigHistory({ gigs }: { gigs: GigView[] }) {
  const past = gigs.filter((g) => g.isPast);
  const coming = gigs.filter((g) => !g.isPast).reverse();
  const years = [...new Set(past.map((g) => dateParts(g.startsAt).year))];
  return (
    <div className="space-y-8 px-4 sm:px-0">
      {coming.length > 0 && (
        <section>
          <h2 className="mb-1 font-bold text-17">これから行く</h2>
          <ul>
            {coming.map((gig) => (
              <li key={gig.id}>
                <GigLine gig={gig} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {years.map((year) => {
        const list = past.filter((g) => dateParts(g.startsAt).year === year);
        return (
          <section key={year}>
            <h2
              className="voice tabular mb-2 text-40"
              style={{ fontStretch: "150%", fontWeight: 760 }}
            >
              {year}
            </h2>
            <ul>
              {list.map((gig) => (
                <li key={gig.id}>
                  <GigLine gig={gig} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
