"use client";

import { Switch as Base } from "@base-ui/react/switch";
import { type ReactNode, useId } from "react";

export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-4 py-1">
      <div className="flex-1">
        <span id={id} className="block font-bold text-15">
          {label}
        </span>
        {hint && (
          <span id={`${id}-hint`} className="block text-13 text-ink-2">
            {hint}
          </span>
        )}
      </div>
      <Base.Root
        checked={checked}
        onCheckedChange={onChange}
        aria-labelledby={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="tap h-7 w-12 shrink-0 rounded-full bg-ink-3 p-0.5 transition-colors data-checked:bg-ink"
      >
        <Base.Thumb className="block size-6 rounded-full bg-raised transition-transform data-checked:translate-x-5" />
      </Base.Root>
    </div>
  );
}
