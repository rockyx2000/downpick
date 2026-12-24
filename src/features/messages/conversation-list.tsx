"use client";

import { useQuery } from "@tanstack/react-query";
import { SquarePen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ConversationView, Viewer } from "@/domain/types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Avatar, AvatarStack } from "@/ui/avatar";
import { IconButton } from "@/ui/button";
import { useOpen } from "@/ui/dialog";
import { PageHeader } from "@/ui/page-header";
import { TimeAgo } from "@/ui/time-ago";
import { conversationName } from "../posts/share-dialog";
import { NewConversation } from "./new-conversation";

function lastLine(room: ConversationView, viewer: Viewer): string {
  const { last } = room;
  if (!last) return "まだメッセージはありません";
  const what =
    last.body ||
    (last.kind === "post" ? "投稿を送りました" : "写真を送りました");
  if (last.senderId === viewer.id) return `自分: ${what}`;
  if (!room.isGroup) return what;
  const sender = room.members.find((m) => m.id === last.senderId);
  return sender ? `${sender.name}: ${what}` : what;
}

export function RoomFace({
  room,
  size,
}: {
  room: ConversationView;
  size: number;
}) {
  if (room.isGroup) {
    return <AvatarStack users={room.others.slice(0, 2)} size={size * 0.72} />;
  }
  return room.others[0] ? <Avatar user={room.others[0]} size={size} /> : null;
}

export function ConversationList({
  viewer,
  initial,
}: {
  viewer: Viewer;
  initial: ConversationView[];
}) {
  const pathname = usePathname();
  const [writing, setWriting] = useOpen();
  const { data: rooms } = useQuery({
    queryKey: ["conversations"],
    queryFn: async () => (await api.conversations.$get()).json(),
    initialData: initial,
  });
  const inRoom = pathname !== "/messages";
  return (
    <section
      aria-label="会話の一覧"
      className={cn(
        "lg:sticky lg:top-6 lg:self-start",
        inRoom && "max-lg:hidden",
      )}
    >
      <PageHeader title="メッセージ" className="mb-3">
        <IconButton
          icon={SquarePen}
          label="新しいメッセージ"
          onClick={() => setWriting(true)}
        />
      </PageHeader>
      {rooms.length === 0 ? (
        <p className="px-4 text-13 text-ink-2 sm:px-0">
          まだ会話はありません。右上のボタンから始められます。
        </p>
      ) : (
        <ul className="px-2 sm:px-0">
          {rooms.map((room) => {
            const active = pathname === `/messages/${room.id}`;
            const unread = room.unread > 0 && !active;
            return (
              <li key={room.id}>
                <Link
                  href={`/messages/${room.id}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-control px-2 py-2.5",
                    active ? "bg-line" : "hover:bg-line",
                  )}
                >
                  <span className="grid w-12 shrink-0 place-items-center">
                    <RoomFace room={room} size={44} />
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="flex items-baseline gap-2">
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate",
                          unread ? "font-extrabold" : "font-bold",
                        )}
                      >
                        {conversationName(room)}
                      </span>
                      {room.last && (
                        <TimeAgo
                          iso={room.last.createdAt}
                          className="shrink-0 text-12 text-ink-3"
                        />
                      )}
                    </span>
                    <span className="flex items-center gap-2 text-13">
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate",
                          unread ? "font-bold" : "text-ink-2",
                        )}
                      >
                        {lastLine(room, viewer)}
                      </span>
                      {unread && (
                        <span
                          role="img"
                          aria-label={`未読${room.unread}件`}
                          className="pick-mask h-3 w-2.5 shrink-0 bg-hot"
                        />
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <NewConversation open={writing} onOpenChange={setWriting} />
    </section>
  );
}
