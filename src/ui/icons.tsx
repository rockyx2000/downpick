import type { SVGProps } from "react";
import { BRAND, PICK_PATH } from "@/lib/brand";
import { cn } from "@/lib/cn";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const HAND =
  "M8.4 21.6v-2.4C6.3 18 5 15.9 4.7 13.4L3.6 4.6a1.65 1.65 0 0 1 3.27-.42L7.7 10a2.05 2.05 0 0 1 4.1-.5 2.05 2.05 0 0 1 4.1.5l1.2-4.5a1.65 1.65 0 0 1 3.2.8l-1.7 7.6c-.5 2.3-1.4 4.2-2.8 5.3v2.4";
const THUMB = "M7.9 13.3h5.3a1.6 1.6 0 0 1 0 3.2h-2.4";

/** メロイックサイン。線の太さと丸みは lucide のアイコンに合わせてある。 */
export function HornsIcon({
  size = 24,
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d={HAND} fill={filled ? "currentColor" : "none"} />
      <path d={THUMB} stroke={filled ? "var(--ground)" : "currentColor"} />
    </svg>
  );
}

/** ピックに、ダウンストロークの記号(⊓)を抜いたロゴ。 */
export function LogoMark({ size = 28, ...props }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size * 1.16}
      viewBox="0 0 100 116"
      {...props}
    >
      <path d={PICK_PATH} fill="currentColor" />
      <path
        d="M31 62V33H69V62"
        fill="none"
        stroke="var(--logo-cut, var(--ground))"
        strokeWidth={13}
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={22} />
      <span
        className="voice text-[1.35rem]"
        style={{ fontStretch: "86%", fontWeight: 800 }}
      >
        {BRAND.name}
      </span>
    </span>
  );
}
