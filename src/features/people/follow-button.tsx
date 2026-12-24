"use client";

import type { FollowState } from "@/domain/types";
import { useFollow } from "@/lib/use-follow";
import { Button } from "@/ui/button";

const LABEL: Record<FollowState, string> = {
  none: "フォローする",
  pending: "申請中",
  accepted: "フォロー中",
};

export function FollowButton({
  username,
  name,
  initial,
  size = "sm",
  className,
}: {
  username: string;
  name: string;
  initial: FollowState;
  size?: "sm" | "md";
  className?: string;
}) {
  const { state, setFollowing } = useFollow(username, initial);
  return (
    <Button
      size={size}
      variant={state === "none" ? "solid" : "outline"}
      className={className}
      aria-label={`${name}を${LABEL[state]}`}
      aria-pressed={state !== "none"}
      onClick={() => setFollowing(state === "none")}
    >
      {LABEL[state]}
    </Button>
  );
}
