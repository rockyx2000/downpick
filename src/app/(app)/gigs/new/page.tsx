import type { Metadata } from "next";
import { Suspense } from "react";
import { GigForm } from "@/features/gigs/gig-form";
import { requireViewer } from "@/server/auth/viewer";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "ライブを登録" };

export default function NewGigPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="ライブを登録" back />
      <Suspense fallback={<div className="skeleton h-96" />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireViewer();
  return <GigForm />;
}
