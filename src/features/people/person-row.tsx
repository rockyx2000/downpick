import { Lock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { PersonView, UserRef } from "@/domain/types";
import { Avatar } from "@/ui/avatar";
import { GenreName } from "@/ui/genre-name";
import { heat } from "@/ui/heat";
import { FollowButton } from "./follow-button";

export function UserRow({
  user,
  children,
  action,
  size = 40,
}: {
  user: UserRef;
  children?: ReactNode;
  action?: ReactNode;
  size?: number;
}) {
  return (
    <div className="flex items-center gap-3">
      <Link href={`/u/${user.username}`} className="shrink-0" tabIndex={-1}>
        <Avatar user={user} size={size} />
      </Link>
      <div className="min-w-0 flex-1 leading-snug">
        <Link
          href={`/u/${user.username}`}
          className="block truncate font-bold text-15 underline-offset-4 hover:underline"
        >
          {user.name}
        </Link>
        {children ?? (
          <span className="block truncate text-13 text-ink-3">
            @{user.username}
          </span>
        )}
      </div>
      {action}
    </div>
  );
}

/** 人の一覧の1行。音の近さと、好きなジャンルを添える。 */
export function PersonRow({ person }: { person: PersonView }) {
  return (
    <UserRow
      user={person}
      action={
        !person.isMe && (
          <FollowButton
            username={person.username}
            name={person.name}
            initial={person.follow}
          />
        )
      }
    >
      <span className="flex h-5 items-center gap-2 text-13 text-ink-3">
        {person.isPrivate && <Lock size={12} aria-label="鍵アカウント" />}
        {person.closeness !== null && (
          <span className="shrink-0">
            近さ
            <b className="tabular" style={{ color: heat(person.closeness) }}>
              {person.closeness}
            </b>
          </span>
        )}
        {/* 入りきらない2つめは次の行へ落として隠す。文字の途中では切らない */}
        <span className="flex h-5 min-w-0 flex-1 flex-wrap gap-x-2 overflow-hidden text-ink-2">
          {person.genres.slice(0, 2).map((slug) => (
            <GenreName
              key={slug}
              slug={slug}
              small
              className="max-w-full truncate leading-5"
            />
          ))}
        </span>
      </span>
    </UserRow>
  );
}
