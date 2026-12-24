import type { Metadata } from "next";
import { Suspense } from "react";
import { BackToRooms } from "@/features/messages/back-link";
import { Thread } from "@/features/messages/thread";
import { requireViewer } from "@/server/auth/viewer";
import { orNotFound } from "@/server/page";
import { getConversation, listMessages } from "@/server/services/messages";

export const metadata: Metadata = { title: "メッセージ" };

export default function ThreadPage({ params }: PageProps<"/messages/[id]">) {
  return (
    <Suspense fallback={<div className="h-[60dvh]" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({
  params,
}: Pick<PageProps<"/messages/[id]">, "params">) {
  const viewer = await requireViewer();
  const { id } = await params;
  const room = orNotFound(() => getConversation(viewer, id));
  return (
    <Thread
      key={id}
      room={room}
      viewer={viewer}
      first={listMessages(viewer, id)}
      back={<BackToRooms />}
    />
  );
}
