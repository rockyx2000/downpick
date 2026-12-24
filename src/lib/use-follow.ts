"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import type { FollowState } from "@/domain/types";
import { toastError } from "@/ui/toast";
import { api } from "./api";
import { postKeys } from "./post-cache";

/**
 * この画面を開いてから変えたフォロー状態。
 * 同じ人は投稿、おすすめ、検索、通知に同時に出るので、ここだけを見れば全部揃う。
 */
const useChanged = create<Record<string, FollowState>>(() => ({}));

export function useFollow(username: string, initial: FollowState) {
  const client = useQueryClient();
  const state = useChanged((s) => s[username]) ?? initial;
  const mutation = useMutation({
    mutationFn: async (on: boolean): Promise<FollowState> => {
      const param = { username };
      if (!on) {
        await api.people[":username"].follow.$delete({ param });
        return "none";
      }
      const response = await api.people[":username"].follow.$put({ param });
      return (await response.json()).follow;
    },
    onMutate: (on) => {
      useChanged.setState({ [username]: on ? "accepted" : "none" });
      return state;
    },
    onSuccess: (next) => {
      useChanged.setState({ [username]: next });
      void client.invalidateQueries({ queryKey: postKeys.feed("following") });
      void client.invalidateQueries({ queryKey: ["person", username] });
    },
    onError: (error, _on, before) => {
      useChanged.setState({ [username]: before ?? initial });
      toastError(error);
    },
  });
  return { state, setFollowing: mutation.mutate, busy: mutation.isPending };
}
