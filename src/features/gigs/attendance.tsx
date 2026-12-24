"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { GigView } from "@/domain/types";
import { api } from "@/lib/api";
import { Button } from "@/ui/button";
import { toastError } from "@/ui/toast";

type Status = GigView["mine"];

/** 「行く」「気になる」。終わったライブでは「参戦した」だけになる。 */
export function Attendance({
  gig,
  size = "md",
}: {
  gig: Pick<GigView, "id" | "mine" | "isPast" | "title">;
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const client = useQueryClient();
  const [status, setStatus] = useState<Status>(gig.mine);
  const mutation = useMutation({
    mutationFn: async ({ next }: { next: Status; before: Status }) =>
      (
        await api.gigs[":id"].attendance.$put({
          param: { id: gig.id },
          json: { status: next },
        })
      ).json(),
    onMutate: ({ next }) => setStatus(next),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["gigs"] });
      router.refresh();
    },
    onError: (error, { before }) => {
      setStatus(before);
      toastError(error);
    },
  });
  const button = (value: Exclude<Status, null>, off: string, on: string) => (
    <Button
      size={size}
      variant={status === value ? "solid" : "outline"}
      aria-pressed={status === value}
      onClick={() =>
        mutation.mutate({
          next: status === value ? null : value,
          before: status,
        })
      }
    >
      {status === value ? on : off}
    </Button>
  );
  return (
    <div className="flex gap-2">
      {gig.isPast ? (
        button("going", "参戦した", "参戦した")
      ) : (
        <>
          {button("going", "行く", "行く")}
          {button("interested", "気になる", "気になる")}
        </>
      )}
    </div>
  );
}
