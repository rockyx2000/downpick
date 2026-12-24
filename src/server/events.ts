import { EventEmitter } from "node:events";
import type { AppEvent } from "@/domain/types";

/** 1プロセスで完結する通知の配線。複数台にするときは Redis などに差し替える。(ADR 0015) */
const holder = globalThis as unknown as { downpickBus?: EventEmitter };
holder.downpickBus ??= new EventEmitter().setMaxListeners(0);
const bus = holder.downpickBus;

export const publish = (userId: string, event: AppEvent): void => {
  bus.emit(userId, event);
};

export function subscribe(
  userId: string,
  listener: (event: AppEvent) => void,
): () => void {
  bus.on(userId, listener);
  return () => bus.off(userId, listener);
}
