import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { DemoButton, LoginForm } from "@/features/entrance/login-form";
import { getViewer } from "@/server/auth/viewer";

export const metadata: Metadata = { title: "ログイン" };

export default function LoginPage() {
  return (
    <>
      <h1 className="sr-only">ログイン</h1>
      <Suspense>
        <Demo />
      </Suspense>
      <LoginForm />
      <p className="mt-6 text-13 text-ink-2">
        はじめての方は
        <Link
          href="/signup"
          className="ml-1 font-bold text-ink underline underline-offset-4"
        >
          アカウントを作る
        </Link>
      </p>
    </>
  );
}

async function Demo() {
  if (await getViewer()) redirect("/");
  await connection();
  return process.env.DEMO_PASSWORD ? <DemoButton /> : null;
}
