"use client";

import { useMutation } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type { GigView } from "@/domain/types";
import { api } from "@/lib/api";
import { ConfirmDialog, useOpen } from "@/ui/dialog";
import { ActionMenu } from "@/ui/menu";
import { toast, toastError } from "@/ui/toast";

/** 登録した本人だけに出る操作。 */
export function GigMenu({ gig }: { gig: Pick<GigView, "id" | "title"> }) {
  const router = useRouter();
  const [asking, setAsking] = useOpen();
  const remove = useMutation({
    mutationFn: async () => api.gigs[":id"].$delete({ param: { id: gig.id } }),
    onSuccess: () => {
      toast("ライブを削除しました。");
      router.push("/gigs");
      router.refresh();
    },
    onError: toastError,
  });
  return (
    <>
      <ActionMenu
        label="ライブへの操作"
        actions={[
          {
            label: "削除する",
            icon: Trash2,
            danger: true,
            onSelect: () => setAsking(true),
          },
        ]}
      />
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`「${gig.title}」を削除しますか`}
        action="削除する"
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
      >
        行く人の記録も消えます。投稿は残りますが、ライブとの結びつきは外れます。元には戻せません。
      </ConfirmDialog>
    </>
  );
}
