import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "@/features/entrance/signup-form";

export const metadata: Metadata = { title: "アカウントを作る" };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-5 font-bold text-21">アカウントを作る</h1>
      <SignupForm />
      <p className="mt-6 text-13 text-ink-2">
        登録済みの方は
        <Link
          href="/login"
          className="ml-1 font-bold text-ink underline underline-offset-4"
        >
          ログイン
        </Link>
      </p>
    </>
  );
}
