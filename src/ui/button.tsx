import { LoaderCircle, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "solid" | "outline" | "quiet" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
  solid: "bg-ink text-ground hover:opacity-85",
  outline:
    "border border-line-strong text-ink hover:border-ink hover:bg-surface",
  quiet: "text-ink hover:bg-line",
  danger:
    "border border-danger text-danger hover:bg-[color-mix(in_oklab,var(--danger)_12%,transparent)]",
};
const SIZE: Record<Size, string> = {
  sm: "h-8 px-3 text-13",
  md: "h-10 px-4 text-15",
  lg: "h-12 px-6 text-15",
};

export const buttonClass = (
  variant: Variant = "solid",
  size: Size = "md",
  className?: string,
) =>
  cn(
    "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-control font-bold transition-[opacity,background-color,border-color] disabled:opacity-45",
    VARIANT[variant],
    SIZE[size],
    className,
  );

type ButtonProps = ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
  /** 通信中。押せなくなり、ラベルの幅は変わらない。 */
  busy?: boolean;
};

export function Button({
  variant,
  size,
  busy = false,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, cn("relative", className))}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...props}
    >
      <span
        className={cn(
          "inline-flex items-center justify-center gap-2",
          busy && "invisible",
        )}
      >
        {children}
      </span>
      {busy && (
        <LoaderCircle
          aria-hidden="true"
          size={18}
          className="absolute animate-spin"
        />
      )}
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

type IconButtonProps = Omit<ComponentProps<"button">, "children"> & {
  icon: LucideIcon | ((p: { size?: number }) => ReactNode);
  label: string;
  size?: number;
  /** 入り切りのあるボタン。入っている間は塗りつぶす */
  pressed?: boolean;
};

/** 絵だけのボタン。ラベルは読み上げとツールチップに使う。 */
export function IconButton({
  icon: Icon,
  label,
  size = 22,
  pressed,
  className,
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn(
        "tap inline-grid size-9 shrink-0 place-items-center rounded-control transition-colors disabled:opacity-45",
        pressed
          ? "bg-ink text-ground"
          : "text-ink-2 hover:bg-line hover:text-ink",
        className,
      )}
      {...props}
    >
      <Icon size={size} />
    </button>
  );
}
