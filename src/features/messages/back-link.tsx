import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export function BackToRooms() {
  return (
    <Link
      href="/messages"
      aria-label="会話の一覧へ戻る"
      className="tap -ml-1 grid size-9 place-items-center lg:hidden"
    >
      <ArrowLeft size={22} />
    </Link>
  );
}
