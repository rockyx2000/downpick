"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { UserRef } from "@/domain/types";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/ui/button";
import { toast, toastError } from "@/ui/toast";
import { UserRow } from "../people/person-row";

export function BlockedList({ initial }: { initial: UserRef[] }) {
  const router = useRouter();
  const [people, setPeople] = useState(initial);
  const unblock = useMutation({
    mutationFn: async (username: string) => {
      await api.people[":username"].block.$delete({ param: { username } });
      return username;
    },
    onSuccess: (username) => {
      setPeople((all) => all.filter((p) => p.username !== username));
      toast("ブロックを解除しました。");
      router.refresh();
    },
    onError: toastError,
  });
  if (people.length === 0) {
    return <p className="text-ink-2">ブロックしている人はいません。</p>;
  }
  return (
    <ul className="space-y-3">
      {people.map((person) => (
        <li key={person.id}>
          <UserRow
            user={person}
            action={
              <Button
                size="sm"
                variant="outline"
                busy={
                  unblock.isPending && unblock.variables === person.username
                }
                onClick={() => unblock.mutate(person.username)}
              >
                解除する
              </Button>
            }
          />
        </li>
      ))}
    </ul>
  );
}

export function SignOut() {
  const leave = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signOut();
      if (error) throw new Error("ログアウトできませんでした。");
    },
    // 隠れて残っている画面や手もとの控えごと、まっさらにする
    onSuccess: () => window.location.assign("/login"),
    onError: toastError,
  });
  return (
    <Button
      variant="outline"
      busy={leave.isPending}
      onClick={() => leave.mutate()}
    >
      ログアウトする
    </Button>
  );
}
