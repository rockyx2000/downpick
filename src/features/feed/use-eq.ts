"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type EqLevels, isSameEq } from "@/domain/eq";
import type { Page, PostView } from "@/domain/types";
import { api } from "@/lib/api";
import { postKeys } from "@/lib/post-cache";
import { toastError } from "@/ui/toast";

const APPLY_DELAY_MS = 350;
const KEY = ["eq"] as const;

/** 画面には右の柱とシートの2か所にEQがあるので、待ち時間は共有する。 */
let timer: ReturnType<typeof setTimeout> | undefined;
let confirmed: EqLevels | undefined;

/** フィードEQ。動かすとすぐ目盛りが変わり、手が止まったら保存して並べ直す。 */
export function useEq(initial: EqLevels) {
  const client = useQueryClient();
  const { data: levels } = useQuery({
    queryKey: KEY,
    queryFn: async () => (await api.me.eq.$get()).json(),
    initialData: initial,
    staleTime: Number.POSITIVE_INFINITY,
  });

  /** なぞっている間は描画を待たずに続けて呼ばれるので、いつも最新の値から作る。 */
  const update = (change: (now: EqLevels) => EqLevels): void => {
    const now = client.getQueryData<EqLevels>(KEY) ?? initial;
    const next = change(now);
    if (isSameEq(now, next)) return;
    confirmed ??= now;
    client.setQueryData(KEY, next);
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        await api.me.eq.$put({ json: next });
        confirmed = undefined;
        const feed = postKeys.feed("eq");
        const first = await (
          await api.feed.$get({ query: { tab: "eq" } })
        ).json();
        client.setQueryData<{
          pages: Page<PostView>[];
          pageParams: (string | undefined)[];
        }>(feed, { pages: [first], pageParams: [undefined] });
      } catch (error) {
        if (confirmed) client.setQueryData(KEY, confirmed);
        confirmed = undefined;
        toastError(error);
      }
    }, APPLY_DELAY_MS);
  };
  return { levels, update };
}
