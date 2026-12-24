"use client";

import { Menu as Base } from "@base-ui/react/menu";
import { Ellipsis, type LucideIcon } from "lucide-react";
import type { ReactElement } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./button";
import { useOpen } from "./dialog";

export type MenuAction = {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
};

export function ActionMenu({
  label,
  actions,
  trigger,
}: {
  label: string;
  actions: (MenuAction | false | null | undefined)[];
  trigger?: ReactElement;
}) {
  const [open, setOpen] = useOpen();
  const items = actions.filter((a) => !!a);
  if (items.length === 0) return null;
  return (
    <Base.Root open={open} onOpenChange={setOpen}>
      <Base.Trigger
        render={trigger ?? <IconButton icon={Ellipsis} label={label} />}
      />
      <Base.Portal>
        <Base.Positioner
          sideOffset={6}
          align="end"
          collisionPadding={12}
          className="z-50"
        >
          <Base.Popup className="pop min-w-52 rounded-pop bg-raised p-1.5 shadow-pop outline-none">
            {items.map(({ label: text, icon: Icon, onSelect, danger }) => (
              <Base.Item
                key={text}
                onClick={onSelect}
                className={cn(
                  "flex cursor-pointer select-none items-center gap-3 rounded-control px-3 py-2 text-15 outline-none data-highlighted:bg-line",
                  danger && "text-danger",
                )}
              >
                <Icon size={18} aria-hidden="true" />
                {text}
              </Base.Item>
            ))}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
