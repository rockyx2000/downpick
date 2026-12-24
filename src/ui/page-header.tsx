"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./button";

/** 一覧から入った画面の見出し。戻る先がなければホームへ帰る。 */
export function PageHeader({
  title,
  children,
  back = false,
  className,
}: {
  title: ReactNode;
  /** 右端に置く操作 */
  children?: ReactNode;
  back?: boolean;
  className?: string;
}) {
  const router = useRouter();
  return (
    <header
      className={cn(
        "mb-5 flex min-h-10 items-center gap-2 px-4 pt-3 sm:px-0 md:pt-0",
        className,
      )}
    >
      {back && (
        <IconButton
          icon={ArrowLeft}
          label="戻る"
          className="-ml-2"
          onClick={() => {
            if (window.history.length > 1) router.back();
            else router.push("/");
          }}
        />
      )}
      <h1 className="min-w-0 flex-1 truncate font-extrabold text-21">
        {title}
      </h1>
      {children}
    </header>
  );
}
