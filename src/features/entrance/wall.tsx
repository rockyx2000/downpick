import { FAMILIES, familyRank } from "@/domain/families";
import { GENRES } from "@/domain/genres";
import { estimateWidth, genreVoice } from "@/domain/voice";
import { GenreName } from "@/ui/genre-name";

/** 1秒に進む距離(em)。ドゥームは這い、グラインドは駆け抜ける。 */
const pace = (speed: number): number => 0.09 + (speed / 10) ** 2.6 * 3.1;

/**
 * 入口の見せ場。88のジャンル名を系統ごとの段に組み、その音楽の速さで流す。
 * 字幅と太さも音から決まるので、上から下へ「遅く重い」から「速く詰まった」へ変わっていく。
 */
export function GenreTide() {
  return (
    <div
      aria-hidden="true"
      className="tide flex h-full select-none flex-col justify-between overflow-hidden bg-[#1c2124] py-[1.5cqh]"
    >
      {FAMILIES.map((family) => {
        const genres = GENRES.filter((g) => g.family === family.slug);
        const width = genres.reduce(
          (sum, g) => sum + estimateWidth(g.name, genreVoice(g)) + 0.5,
          0,
        );
        // 短い段でも画面を埋められるまでくり返す
        const copies = Math.max(1, Math.ceil(34 / width));
        const slugs = Array.from({ length: copies }, (_, n) =>
          genres.map((g) => ({ id: `${g.slug}-${n}`, slug: g.slug })),
        ).flat();
        const strip = (
          <span className="flex shrink-0">
            {slugs.map(({ id, slug }) => (
              <GenreName key={id} slug={slug} className="pr-[0.5em]" />
            ))}
          </span>
        );
        return (
          <div
            key={family.slug}
            className="tide-row flex w-max whitespace-nowrap"
            style={{
              color: `var(--tide-${familyRank(family.slug)})`,
              animationDuration: `${Math.round((width * copies) / pace(family.speed))}s`,
            }}
          >
            {strip}
            {strip}
          </div>
        );
      })}
    </div>
  );
}
