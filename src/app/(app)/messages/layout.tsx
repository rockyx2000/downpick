import { Suspense } from "react";
import { ConversationList } from "@/features/messages/conversation-list";
import { requireViewer } from "@/server/auth/viewer";
import { listConversations } from "@/server/services/messages";

/** 広い画面では一覧と会話を並べ、狭い画面ではどちらか片方だけを見せる。 */
export default function MessagesLayout({ children }: LayoutProps<"/messages">) {
  return (
    <div className="mx-auto max-w-5xl lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-8">
      <Suspense fallback={<div className="max-lg:hidden" />}>
        <Rooms />
      </Suspense>
      {children}
    </div>
  );
}

async function Rooms() {
  const viewer = await requireViewer();
  return (
    <ConversationList viewer={viewer} initial={listConversations(viewer)} />
  );
}
