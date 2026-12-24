import { Suspense } from "react";
import { LiveEvents } from "@/features/shell/live";
import { Nav, NavSkeleton } from "@/features/shell/nav";
import { getViewer } from "@/server/auth/viewer";
import { unreadCounts } from "@/server/services/notifications";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto max-w-[82rem] md:grid md:grid-cols-[4.75rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)]">
      <div className="contents md:block">
        <Suspense fallback={<NavSkeleton />}>
          <ViewerNav />
        </Suspense>
      </div>
      <main
        id="main"
        className="min-w-0 pb-[calc(var(--tabbar)+1.5rem)] md:px-6 md:pt-6 md:pb-16"
      >
        {children}
      </main>
    </div>
  );
}

async function ViewerNav() {
  const viewer = await getViewer();
  if (!viewer) return <NavSkeleton />;
  return (
    <>
      <Nav viewer={viewer} counts={unreadCounts(viewer.id)} />
      <LiveEvents />
    </>
  );
}
