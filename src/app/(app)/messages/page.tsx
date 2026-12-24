import type { Metadata } from "next";

export const metadata: Metadata = { title: "メッセージ" };

export default function MessagesPage() {
  return (
    <p className="grid h-[60dvh] place-items-center text-13 text-ink-2 max-lg:hidden">
      左の一覧から会話を選んでください。
    </p>
  );
}
