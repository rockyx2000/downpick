"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PersonView, UserRef } from "@/domain/types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useDebounced } from "@/lib/use-debounced";
import { Avatar } from "@/ui/avatar";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { inputClass, TextField } from "@/ui/field";
import { toastError } from "@/ui/toast";

const MAX_OTHERS = 15;

/** 相手を選んで会話を始める。2人以上選ぶとグループになる。 */
export function NewConversation({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<UserRef[]>([]);
  const [title, setTitle] = useState("");
  const text = useDebounced(query.trim());
  const { data: found } = useQuery({
    queryKey: ["people-to-talk", text],
    queryFn: async (): Promise<PersonView[]> =>
      text
        ? (await (await api.search.$get({ query: { q: text } })).json()).people
        : (await api.people.suggested.$get()).json(),
    enabled: open,
    staleTime: 60_000,
  });
  const people = found?.filter((p) => !p.isMe) ?? [];

  const start = useMutation({
    mutationFn: async () =>
      (
        await api.conversations.$post({
          json: {
            userIds: chosen.map((u) => u.id),
            title: chosen.length > 1 ? title.trim() || null : null,
          },
        })
      ).json(),
    onSuccess: (room) => {
      void client.invalidateQueries({ queryKey: ["conversations"] });
      onOpenChange(false);
      setChosen([]);
      setTitle("");
      setQuery("");
      router.push(`/messages/${room.id}`);
    },
    onError: toastError,
  });

  const toggle = (person: UserRef) =>
    setChosen((all) =>
      all.some((u) => u.id === person.id)
        ? all.filter((u) => u.id !== person.id)
        : [...all, person].slice(0, MAX_OTHERS),
    );

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="新しいメッセージ"
      footer={
        <Button
          disabled={chosen.length === 0}
          busy={start.isPending}
          onClick={() => start.mutate()}
        >
          {chosen.length > 1 ? "グループをつくる" : "会話を始める"}
        </Button>
      }
    >
      {chosen.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-1.5">
          {chosen.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => toggle(person)}
                aria-label={`${person.name}を外す`}
                className="flex h-8 items-center gap-1.5 rounded-chip bg-line px-2.5 font-bold text-13"
              >
                {person.name}
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {chosen.length > 1 && (
        <TextField
          label="グループ名"
          optional
          maxLength={40}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
        />
      )}
      <input
        type="search"
        value={query}
        aria-label="名前かユーザー名で探す"
        placeholder="名前かユーザー名で探す"
        onChange={(event) => setQuery(event.currentTarget.value)}
        className={cn(inputClass, "h-11")}
      />
      <ul className="mt-3 min-h-64">
        {people.map((person) => {
          const on = chosen.some((u) => u.id === person.id);
          return (
            <li key={person.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(person)}
                className="flex w-full items-center gap-3 rounded-control px-2 py-2 text-left hover:bg-line"
              >
                <Avatar user={person} size={36} />
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block truncate font-bold">
                    {person.name}
                  </span>
                  <span className="block truncate text-13 text-ink-3">
                    @{person.username}
                  </span>
                </span>
                {on && <Check size={20} aria-hidden="true" />}
              </button>
            </li>
          );
        })}
        {found && people.length === 0 && (
          <li className="py-6 text-center text-13 text-ink-2">
            「{text}」という人は見つかりません。
          </li>
        )}
      </ul>
    </Dialog>
  );
}
