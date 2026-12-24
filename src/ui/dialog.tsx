"use client";

import { Dialog as Base } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { type ReactNode, useLayoutEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "./button";

/**
 * 開閉の状態。画面を離れたら必ず閉じる。
 * Next.js は離れた画面を隠して残すので、閉じておかないと戻ったときに開いたままになる。(ADR 0022)
 */
export function useOpen(initial = false) {
  const [open, setOpen] = useState(initial);
  useLayoutEffect(() => () => setOpen(false), []);
  return [open, setOpen] as const;
}

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** 見出しを読み上げだけに使う */
  hideTitle?: boolean;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  /** 返事を求める確認。読み上げにも、ただの小窓ではないと伝える */
  alert?: boolean;
};

/** 小さい画面では下から出るシート、大きい画面では中央のダイアログ。 */
export function Dialog({
  open,
  onOpenChange,
  title,
  hideTitle,
  description,
  children,
  footer,
  wide,
  alert,
}: DialogProps) {
  return (
    <Base.Root open={open} onOpenChange={onOpenChange}>
      <Base.Portal>
        <Base.Backdrop className="scrim fixed inset-0 z-50" />
        <Base.Viewport className="fixed inset-0 z-50 grid place-items-end sm:place-items-center sm:p-6">
          <Base.Popup
            {...(alert && { role: "alertdialog" })}
            className={cn(
              "sheet flex max-h-[88dvh] w-full flex-col rounded-t-pop bg-raised shadow-pop outline-none sm:max-h-[84dvh] sm:rounded-pop",
              wide ? "sm:max-w-2xl" : "sm:max-w-md",
            )}
          >
            <header
              className={cn(
                "flex items-center gap-3 px-5 pt-4 pb-2",
                hideTitle && "sr-only",
              )}
            >
              <Base.Title className="flex-1 font-bold text-17">
                {title}
              </Base.Title>
              <Base.Close render={<IconButton icon={X} label="閉じる" />} />
            </header>
            {description && (
              <Base.Description className="px-5 pb-3 text-13 text-ink-2">
                {description}
              </Base.Description>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5">
              {children}
            </div>
            {footer && (
              <footer className="flex justify-end gap-2 border-line border-t px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {footer}
              </footer>
            )}
          </Base.Popup>
        </Base.Viewport>
      </Base.Portal>
    </Base.Root>
  );
}

/** 取り返しのつかない操作の前に、何が起きるかを一文で確かめる。 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  children,
  action,
  onConfirm,
  busy,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  action: string;
  onConfirm: () => void;
  busy?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      alert
      footer={
        <>
          <Button variant="quiet" onClick={() => onOpenChange(false)}>
            やめる
          </Button>
          <Button variant="danger" busy={busy} onClick={onConfirm}>
            {action}
          </Button>
        </>
      }
    >
      <p className="text-ink-2">{children}</p>
    </Dialog>
  );
}
