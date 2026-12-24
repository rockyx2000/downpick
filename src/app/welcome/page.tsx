import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Welcome } from "@/features/entrance/welcome";
import { getViewer } from "@/server/auth/viewer";
import { favoriteGenres } from "@/server/services/feed";

export const metadata: Metadata = { title: "はじめに" };

export default function WelcomePage() {
  return (
    <Suspense>
      <Start />
    </Suspense>
  );
}

async function Start() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (favoriteGenres(viewer.id).length > 0) redirect("/");
  return <Welcome name={viewer.name} />;
}
