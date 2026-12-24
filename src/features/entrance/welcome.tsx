"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import type { PersonView } from "@/domain/types";
import { api } from "@/lib/api";
import { Button } from "@/ui/button";
import { Logo } from "@/ui/icons";
import { toastError } from "@/ui/toast";
import { GenreSearchField, GenreWall } from "../genres/genre-wall";
import { PersonRow } from "../people/person-row";

const MAX = 20;

/** 登録直後。好きなジャンルを選び、音が近い人を見つけてからホームへ行く。 */
export function Welcome({ name }: { name: string }) {
  const [query, setQuery] = useState("");
  const [genres, setGenres] = useState<string[]>([]);
  const [people, setPeople] = useState<PersonView[] | null>(null);
  const save = useMutation({
    mutationFn: async () => {
      await api.me.genres.$put({ json: { genres } });
      return (await api.people.suggested.$get()).json();
    },
    onSuccess: (list) => {
      setPeople(list);
      window.scrollTo({ top: 0 });
    },
    onError: toastError,
  });
  const toggle = (slug: string) =>
    setGenres((now) =>
      now.includes(slug)
        ? now.filter((g) => g !== slug)
        : now.length < MAX
          ? [...now, slug]
          : now,
    );

  if (people) {
    return (
      <Frame
        title="音が近い人"
        lead="選んだジャンルの鳴りから、近い順に並べました。数字は0から11です。"
      >
        <ul className="space-y-5">
          {people.map((person) => (
            <li key={person.id}>
              <PersonRow person={person} />
            </li>
          ))}
        </ul>
        <Bar>
          <Button size="lg" onClick={() => window.location.assign("/")}>
            ホームへ
          </Button>
        </Bar>
      </Frame>
    );
  }
  return (
    <Frame
      title={`${name}さん、何を聴きますか`}
      lead="1つ以上選んでください。字の幅は速さ、太さは重さを表しています。フィードとおすすめの人は、ここから決まります。"
    >
      <GenreSearchField value={query} onChange={setQuery} />
      <div className="mt-6">
        <GenreWall query={query} selected={genres} onToggle={toggle} />
      </div>
      <Bar>
        <span className="tabular text-13 text-ink-2" aria-live="polite">
          {genres.length === MAX
            ? `${MAX}個まで選べます`
            : `${genres.length}個選びました`}
        </span>
        <Button
          size="lg"
          disabled={genres.length === 0}
          busy={save.isPending}
          onClick={() => save.mutate()}
        >
          これで始める
        </Button>
      </Bar>
    </Frame>
  );
}

function Frame({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children: React.ReactNode;
}) {
  return (
    <main id="main" className="mx-auto max-w-3xl px-5 pt-8 pb-28">
      <Logo />
      <h1 className="mt-10 font-extrabold text-28">{title}</h1>
      <p className="mt-2 mb-7 max-w-xl text-ink-2">{lead}</p>
      {children}
    </main>
  );
}

function Bar({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-line border-t bg-ground/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-3xl items-center justify-end gap-5 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {children}
      </div>
    </div>
  );
}
