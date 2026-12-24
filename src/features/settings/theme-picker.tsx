"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { THEME_KEY, type Theme } from "../shell/theme";

const CHOICES: { key: Theme; label: string }[] = [
  { key: "system", label: "端末に合わせる" },
  { key: "light", label: "アルミ(明るい)" },
  { key: "dark", label: "ガンメタル(暗い)" },
];

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = (): Theme => {
  const saved = document.documentElement.dataset.theme;
  return saved === "light" || saved === "dark" ? saved : "system";
};

function apply(theme: Theme): void {
  if (theme === "system") {
    delete document.documentElement.dataset.theme;
    localStorage.removeItem(THEME_KEY);
  } else {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }
  for (const listener of listeners) listener();
}

export function ThemePicker() {
  const theme = useSyncExternalStore(subscribe, read, () => "system" as Theme);
  return (
    <fieldset className="flex flex-wrap gap-2" aria-label="配色">
      {CHOICES.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-pressed={theme === key}
          onClick={() => apply(key)}
          className={cn(
            "h-10 rounded-control border px-4",
            theme === key
              ? "border-ink bg-ink font-bold text-ground"
              : "border-line-strong hover:border-ink",
          )}
        >
          {label}
        </button>
      ))}
    </fieldset>
  );
}
