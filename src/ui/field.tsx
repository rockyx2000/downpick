"use client";

import { type ComponentProps, type ReactNode, useId } from "react";
import { cn } from "@/lib/cn";

export const inputClass =
  "w-full rounded-control border border-line-strong bg-raised px-3 text-15 text-ink transition-colors hover:border-ink-3 focus:border-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-focus";

type Shared = {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  /** 右下に「残り」を出す上限 */
  count?: number;
  optional?: boolean;
};

function Frame({
  id,
  label,
  hint,
  error,
  count,
  optional,
  length,
  children,
}: Shared & { id: string; length: number; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-bold text-13">
        {label}
        {optional && (
          <span className="ml-2 font-normal text-12 text-ink-3">任意</span>
        )}
      </label>
      {children}
      <div className="mt-1 flex gap-4 text-12">
        <p
          id={`${id}-note`}
          className={cn("flex-1", error ? "text-danger" : "text-ink-3")}
        >
          {error ?? hint}
        </p>
        {count !== undefined && length > count * 0.8 && (
          <span
            className={cn("tabular", length > count && "font-bold text-danger")}
          >
            あと{count - length}文字
          </span>
        )}
      </div>
    </div>
  );
}

export function TextField({
  label,
  hint,
  error,
  count,
  optional,
  className,
  ...props
}: Shared & Omit<ComponentProps<"input">, "id">) {
  const id = useId();
  return (
    <Frame
      {...{ id, label, hint, error, count, optional }}
      length={String(props.value ?? "").length}
    >
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-note`}
        className={cn(inputClass, "h-11", className)}
        {...props}
      />
    </Frame>
  );
}

export function TextArea({
  label,
  hint,
  error,
  count,
  optional,
  className,
  ...props
}: Shared & Omit<ComponentProps<"textarea">, "id">) {
  const id = useId();
  return (
    <Frame
      {...{ id, label, hint, error, count, optional }}
      length={String(props.value ?? "").length}
    >
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-note`}
        className={cn(
          inputClass,
          "field-sizing-content block max-h-80 min-h-24 resize-none py-2.5 leading-relaxed",
          className,
        )}
        {...props}
      />
    </Frame>
  );
}
