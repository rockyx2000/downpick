import type { Metadata } from "next";
import { Suspense } from "react";
import { NotificationList } from "@/features/notifications/notification-list";
import { requireViewer } from "@/server/auth/viewer";
import { listNotifications } from "@/server/services/notifications";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "通知" };

export default function NotificationsPage() {
  return (
    <div className="mx-auto max-w-[37.5rem]">
      <PageHeader title="通知" className="mb-4" />
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const viewer = await requireViewer();
  return (
    <NotificationList
      first={listNotifications(viewer.id)}
      openedAt={Date.now()}
    />
  );
}
