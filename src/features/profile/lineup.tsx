import Link from "next/link";
import { getGenre } from "@/domain/genres";
import { estimateWidth, genreVoice } from "@/domain/voice";
import { GenreName } from "@/ui/genre-name";

const GAP_EM = 0.55;
const emOf = (slug: string): number => {
  const genre = getGenre(slug);
  return estimateWidth(genre.name, genreVoice(genre));
};

/** 1段目に1つ、2段目に2つ、というように、下の段ほど多く詰める。 */
function rows(slugs: readonly string[]): string[][] {
  const result: string[][] = [];
  let i = 0;
  for (let size = 1; i < slugs.length; size++) {
    const count = Math.min(size, 4);
    result.push(slugs.slice(i, i + count));
    i += count;
  }
  // 最後の段が1つだけ余ると間延びするので、上の段に入れる
  const last = result.at(-1);
  const above = result.at(-2);
  if (last?.length === 1 && above && above.length > 1) {
    above.push(...last);
    result.pop();
  }
  return result;
}

/**
 * 好きなジャンルを、フェスのポスターの出演者のように組む。
 * 各段が枠の幅ちょうどに収まる文字の大きさを、書体の幅から逆算する。
 */
export function Lineup({ genres }: { genres: readonly string[] }) {
  return (
    <div className="@container">
      <ul className="flex flex-col gap-[1.4cqw]">
        {rows(genres).map((row) => {
          const em =
            row.reduce((sum, slug) => sum + emOf(slug), 0) +
            GAP_EM * (row.length - 1);
          return (
            <li key={row.join()}>
              <ul
                className="flex justify-between leading-none"
                style={{ fontSize: `min(${(98 / em).toFixed(2)}cqw, 6.6rem)` }}
              >
                {row.map((slug) => (
                  <li key={slug} className="whitespace-nowrap">
                    <Link
                      href={`/genres/${slug}`}
                      className="block py-[0.06em] decoration-[0.06em] underline-offset-[0.12em] hover:underline"
                    >
                      <GenreName slug={slug} />
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
