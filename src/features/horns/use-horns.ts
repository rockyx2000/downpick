"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { PostView } from "@/domain/types";
import { api } from "@/lib/api";
import { patchPost } from "@/lib/post-cache";
import { toastError } from "@/ui/toast";

const COMMIT_DELAY_MS = 400;

type Pending = {
  timer: ReturnType<typeof setTimeout>;
  /** サーバーが最後に知っている値。失敗したらここへ戻す。 */
  confirmed: number;
};
/** 画面を離れても送り切るよう、部品の外で持つ。 */
const pending = new Map<string, Pending>();

const withLevel = (post: PostView, level: number): PostView => {
  const { total, people, mine } = post.horns;
  return {
    ...post,
    horns: {
      total: total - mine + level,
      people: people + Number(level > 0) - Number(mine > 0),
      mine: level,
    },
  };
};

/** 目盛りの変更。画面にはすぐ出し、通信は指が止まってから1回にまとめる。 */
export function useHorns(post: PostView) {
  const client = useQueryClient();
  return (level: number): void => {
    const before = pending.get(post.id);
    if (!before && level === post.horns.mine) return;
    clearTimeout(before?.timer);
    const confirmed = before?.confirmed ?? post.horns.mine;
    patchPost(client, post.id, (p) => withLevel(p, level));
    const timer = setTimeout(async () => {
      pending.delete(post.id);
      if (level === confirmed) return;
      try {
        await api.posts[":id"].horns.$put({
          param: { id: post.id },
          json: { level },
        });
      } catch (error) {
        patchPost(client, post.id, (p) => withLevel(p, confirmed));
        toastError(error);
      }
    }, COMMIT_DELAY_MS);
    pending.set(post.id, { timer, confirmed });
  };
}
