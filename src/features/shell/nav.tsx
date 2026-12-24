"use client";

import {
  AudioLines,
  Bell,
  House,
  type LucideIcon,
  MessageCircle,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Ticket,
  Waypoints,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { UnreadCounts, Viewer } from "@/domain/types";
import { cn } from "@/lib/cn";
import { Avatar } from "@/ui/avatar";
import { buttonClass } from "@/ui/button";
import { Logo, LogoMark } from "@/ui/icons";
import { useUnread } from "./live";

const isActive = (pathname: string, href: string): boolean =>
  href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);

function Badge({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "tabular grid h-[1.1rem] min-w-[1.1rem] place-items-center rounded-full bg-hot px-1 font-bold text-[0.6875rem] text-on-heat leading-none",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

const withCount = (label: string, count = 0) =>
  count > 0 ? `${label}、未読${count}件` : label;

export function Nav({
  viewer,
  counts,
}: {
  viewer: Viewer;
  counts: UnreadCounts;
}) {
  const pathname = usePathname();
  const unread = useUnread(counts);
  const me = `/u/${viewer.username}`;
  return (
    <>
      <SideNav pathname={pathname} viewer={viewer} me={me} unread={unread} />
      <TopBar pathname={pathname} viewer={viewer} me={me} unread={unread} />
      {/* 会話の中では、文字を打つ欄にいちばん下をゆずる */}
      {!pathname.startsWith("/messages/") && <TabBar pathname={pathname} />}
    </>
  );
}

type Shared = {
  pathname: string;
  viewer: Viewer;
  me: string;
  unread: UnreadCounts;
};

function SideNav({ pathname, viewer, me, unread }: Shared) {
  const items: {
    href: string;
    label: string;
    icon: LucideIcon | "avatar";
    count?: number;
  }[] = [
    { href: "/", label: "ホーム", icon: House },
    { href: "/explore", label: "探す", icon: Search },
    { href: "/riffs", label: "リフ", icon: AudioLines },
    { href: "/gigs", label: "ライブ", icon: Ticket },
    { href: "/genres", label: "系統図", icon: Waypoints },
    {
      href: "/messages",
      label: "メッセージ",
      icon: MessageCircle,
      count: unread.messages,
    },
    {
      href: "/notifications",
      label: "通知",
      icon: Bell,
      count: unread.notifications,
    },
    { href: me, label: "自分", icon: "avatar" },
  ];
  return (
    <nav
      aria-label="メイン"
      className="sticky top-0 hidden h-dvh flex-col px-3 py-5 md:flex xl:px-4"
    >
      <Link
        href="/"
        aria-label="Downpick ホーム"
        className="mb-6 flex h-10 items-center px-3 max-xl:justify-center max-xl:px-0"
      >
        <Logo className="max-xl:hidden" />
        <LogoMark size={26} className="xl:hidden" />
      </Link>
      <ul className="space-y-0.5">
        {items.map(({ href, label, icon: Icon, count = 0 }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={withCount(label, count)}
                title={label}
                className={cn(
                  "relative flex h-11 items-center gap-3.5 rounded-control px-3 transition-colors hover:bg-line max-xl:justify-center max-xl:px-0",
                  active ? "font-extrabold text-ink" : "text-ink-2",
                )}
              >
                <span className="relative grid w-6 place-items-center">
                  {Icon === "avatar" ? (
                    <Avatar user={viewer} size={24} />
                  ) : (
                    <Icon size={23} strokeWidth={active ? 2.4 : 1.75} />
                  )}
                  <Badge
                    count={count}
                    className="absolute -top-2 -right-2.5 xl:hidden"
                  />
                </span>
                <span className="max-xl:hidden">{label}</span>
                <Badge count={count} className="max-xl:hidden" />
                {active && (
                  <span className="pick-mask ml-auto h-2.5 w-2 bg-ink max-xl:absolute max-xl:left-0" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href="/new"
        aria-label="投稿する"
        className={buttonClass("solid", "lg", "mt-5 max-xl:px-0 xl:text-17")}
      >
        <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
        <span className="max-xl:hidden">投稿する</span>
      </Link>
      <div className="mt-auto space-y-0.5">
        {viewer.role === "moderator" && (
          <SmallLink
            href="/moderation"
            label="見回り"
            icon={ShieldCheck}
            pathname={pathname}
          />
        )}
        <SmallLink
          href="/settings"
          label="設定"
          icon={Settings}
          pathname={pathname}
        />
      </div>
    </nav>
  );
}

function SmallLink({
  href,
  label,
  icon: Icon,
  pathname,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  pathname: string;
}) {
  const active = isActive(pathname, href);
  return (
    <Link
      href={href}
      title={label}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-3.5 rounded-control px-3 text-13 hover:bg-line hover:text-ink max-xl:justify-center max-xl:px-0",
        active ? "font-extrabold text-ink" : "text-ink-2",
      )}
    >
      <span className="grid w-6 place-items-center">
        <Icon size={19} strokeWidth={active ? 2.4 : 1.75} />
      </span>
      <span className="max-xl:hidden">{label}</span>
    </Link>
  );
}

function TopBar({ pathname, viewer, me, unread }: Shared) {
  const link = (
    href: string,
    label: string,
    Icon: LucideIcon,
    count: number,
  ) => (
    <Link
      href={href}
      aria-label={withCount(label, count)}
      aria-current={isActive(pathname, href) ? "page" : undefined}
      className="tap relative grid size-9 place-items-center"
    >
      <Icon size={23} strokeWidth={isActive(pathname, href) ? 2.4 : 1.75} />
      <Badge count={count} className="absolute top-0 right-0" />
    </Link>
  );
  return (
    <header className="sticky top-0 z-40 flex h-(--topbar) items-center gap-2 bg-ground/92 px-4 backdrop-blur-md md:hidden">
      <Link href="/" aria-label="Downpick ホーム" className="mr-auto">
        <Logo />
      </Link>
      {link("/notifications", "通知", Bell, unread.notifications)}
      {link("/messages", "メッセージ", MessageCircle, unread.messages)}
      <Link href={me} aria-label="自分のページ" className="tap ml-1">
        <Avatar user={viewer} size={28} />
      </Link>
    </header>
  );
}

function TabBar({ pathname }: { pathname: string }) {
  const tab = (href: string, label: string, Icon: LucideIcon) => {
    const active = isActive(pathname, href);
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] leading-none",
          active ? "font-extrabold text-ink" : "text-ink-2",
        )}
      >
        <Icon size={23} strokeWidth={active ? 2.5 : 1.75} aria-hidden="true" />
        {label}
      </Link>
    );
  };
  return (
    <nav
      aria-label="メイン"
      className="fixed inset-x-0 bottom-0 z-40 flex h-(--tabbar) border-line border-t bg-ground/92 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {tab("/", "ホーム", House)}
      {tab("/explore", "探す", Search)}
      <Link
        href="/new"
        aria-label="投稿する"
        className="relative w-18 shrink-0"
      >
        <span className="pick-mask absolute -top-4 left-1/2 grid h-[4.2rem] w-[3.6rem] -translate-x-1/2 place-items-center bg-ink pb-2 text-ground">
          <Plus size={26} strokeWidth={2.5} />
        </span>
      </Link>
      {tab("/riffs", "リフ", AudioLines)}
      {tab("/gigs", "ライブ", Ticket)}
    </nav>
  );
}

/** ログインした人の情報が届くまでの置き場所。高さだけ合わせて、がたつきを防ぐ。 */
export function NavSkeleton() {
  return (
    <>
      <div className="hidden h-dvh md:block" />
      <div className="h-(--topbar) md:hidden" />
    </>
  );
}
