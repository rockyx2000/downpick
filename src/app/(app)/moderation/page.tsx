import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReportList } from "@/features/moderation/report-list";
import { requireViewer } from "@/server/auth/viewer";
import { listReports } from "@/server/services/reports";
import { Empty } from "@/ui/empty";
import { LinkTabs } from "@/ui/link-tabs";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "見回り" };

const TABS = [
  { key: "open", label: "未対応", href: "/moderation" },
  { key: "resolved", label: "対応済み", href: "/moderation?state=resolved" },
] as const;

export default function ModerationPage({
  searchParams,
}: PageProps<"/moderation">) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="見回り" className="mb-1" />
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({
  searchParams,
}: Pick<PageProps<"/moderation">, "searchParams">) {
  const viewer = await requireViewer();
  // 運営でない人には、この画面があること自体を見せない
  if (viewer.role !== "moderator") notFound();
  const state =
    (await searchParams).state === "resolved" ? "resolved" : ("open" as const);
  const reports = listReports(viewer, state);
  return (
    <>
      <LinkTabs
        label="通報の状態"
        tabs={TABS}
        current={state}
        className="mb-5"
      />
      {reports.length > 0 ? (
        <ReportList key={state} reports={reports} />
      ) : (
        <Empty
          title={
            state === "open"
              ? "未対応の通報はありません"
              : "まだ対応した通報はありません"
          }
        />
      )}
    </>
  );
}
