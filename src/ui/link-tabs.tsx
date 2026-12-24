import Link from "next/link";
import { cn } from "@/lib/cn";

/** URLで切り替わるタブ。共有しても、戻っても、同じ場所に着く。 */
export function LinkTabs({
  label,
  tabs,
  current,
  className,
}: {
  label: string;
  tabs: readonly { key: string; label: string; href: string }[];
  current: string;
  className?: string;
}) {
  return (
    <nav
      aria-label={label}
      className={cn("no-scrollbar overflow-x-auto px-4 sm:px-0", className)}
    >
      <ul className="flex gap-5">
        {tabs.map((tab) => (
          <li key={tab.key}>
            <Link
              href={tab.href}
              scroll={false}
              aria-current={tab.key === current ? "page" : undefined}
              className={cn(
                "tap block whitespace-nowrap py-1 text-17",
                tab.key === current
                  ? "font-extrabold"
                  : "text-ink-3 hover:text-ink",
              )}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
