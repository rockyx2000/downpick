"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { postKeys } from "@/lib/post-cache";
import { Button } from "./button";
import { toastError } from "./toast";

const LABEL = {
  genre: ["好きなジャンルに入れる", "好きなジャンル"],
  band: ["バンドを追いかける", "追いかけ中"],
} as const;

/** ジャンルとバンドのフォロー。人のフォローは承認があるので別の部品にしている。 */
export function FollowToggle({
  kind,
  slug,
  initial,
}: {
  kind: "genre" | "band";
  slug: string;
  initial: boolean;
}) {
  const client = useQueryClient();
  const [on, setOn] = useState(initial);
  const mutation = useMutation({
    mutationFn: async (next: boolean) => {
      const target =
        kind === "genre" ? api.genres[":slug"] : api.bands[":slug"];
      const param = { slug };
      if (next) await target.follow.$put({ param });
      else await target.follow.$delete({ param });
    },
    onMutate: setOn,
    onSuccess: () =>
      client.invalidateQueries({ queryKey: postKeys.feed("eq") }),
    onError: (error, next) => {
      setOn(!next);
      toastError(error);
    },
  });
  return (
    <Button
      size="sm"
      variant={on ? "outline" : "solid"}
      aria-pressed={on}
      onClick={() => mutation.mutate(!on)}
    >
      {LABEL[kind][on ? 1 : 0]}
    </Button>
  );
}
