"use client";

import { Toast } from "@base-ui/react/toast";
import type { ReactNode } from "react";

const manager = Toast.createToastManager();

export const toast = (title: string, undo?: () => void): void => {
  manager.add({
    title,
    timeout: undo ? 7000 : 3500,
    actionProps: undo ? { children: "取り消す", onClick: undo } : undefined,
  });
};

/** 失敗はどれも、サーバーが返した日本語の文をそのまま見せる。 */
export const toastError = (error: unknown): void => {
  manager.add({
    title: error instanceof Error ? error.message : "うまくいきませんでした。",
    timeout: 6000,
    priority: "high",
  });
};

function List() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((item) => (
    <Toast.Root
      key={item.id}
      toast={item}
      swipeDirection="down"
      className="toast pointer-events-auto w-full max-w-md rounded-control bg-ink text-ground shadow-pop"
    >
      <Toast.Content className="flex items-center gap-4 px-4 py-3">
        <Toast.Title className="flex-1 text-13 leading-normal" />
        <Toast.Action className="shrink-0 font-bold text-13 underline underline-offset-4" />
      </Toast.Content>
    </Toast.Root>
  ));
}

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider toastManager={manager} limit={3}>
      {children}
      <Toast.Portal>
        <Toast.Viewport className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--tabbar)+0.75rem)] z-[60] flex flex-col items-center gap-2 md:bottom-6">
          <List />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}
