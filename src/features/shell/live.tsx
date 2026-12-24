"use client";

import {
  type InfiniteData,
  type QueryClient,
  skipToken,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import type { AppEvent, MessageView, Page, UnreadCounts } from "@/domain/types";

export const unreadKey = ["unread"] as const;

/** 未読の数。以後の更新はサーバーからの合図で入るので、取りには行かない。 */
export const useUnread = (initial: UnreadCounts): UnreadCounts =>
  useQuery<UnreadCounts>({
    queryKey: unreadKey,
    queryFn: skipToken,
    initialData: initial,
  }).data ?? initial;

type MessagePages = InfiniteData<Page<MessageView>, string | undefined>;

/** 届いたメッセージを、開いている会話の末尾(先頭ページの頭)に足す。 */
export function addMessage(client: QueryClient, message: MessageView): void {
  client.setQueryData<MessagePages>(
    ["messages", message.conversationId],
    (data) => {
      if (!data) return data;
      const known = data.pages.some((p) =>
        p.items.some((m) => m.id === message.id),
      );
      if (known) return data;
      const [first, ...rest] = data.pages;
      return {
        ...data,
        pages: [{ ...first, items: [message, ...first.items] }, ...rest],
      };
    },
  );
  void client.invalidateQueries({ queryKey: ["conversations"] });
}

/** つながっていなかった間の分は届かないので、変わりうるものを取り直す。 */
const catchUp = (client: QueryClient): void => {
  for (const key of ["messages", "conversations", "notifications"]) {
    void client.invalidateQueries({ queryKey: [key] });
  }
};

/**
 * サーバーからの合図を受け取る。(ADR 0015)
 * 見えていないタブではつながない。ブラウザは同じ相手への接続を6本までしか張れないため。
 */
export function LiveEvents() {
  const client = useQueryClient();
  const connectedBefore = useRef(false);
  useEffect(() => {
    let source: EventSource | undefined;
    const connect = () => {
      source?.close();
      source = undefined;
      if (document.visibilityState !== "visible") return;
      source = new EventSource("/api/events");
      let justOpened = false;
      // 回線が切れてブラウザが自動でつなぎ直したときも、ここを通る
      source.onopen = () => {
        justOpened = true;
      };
      source.onmessage = ({ data }) => {
        const event: AppEvent = JSON.parse(data);
        if (event.type === "message") {
          addMessage(client, event.message);
          return;
        }
        const before = client.getQueryData<UnreadCounts>(unreadKey);
        const { counts } = event;
        client.setQueryData(unreadKey, counts);
        if (justOpened) {
          // つないだ直後には、必ずいまの未読の数が届く
          justOpened = false;
          const missed =
            before !== undefined &&
            (counts.messages > before.messages ||
              counts.notifications > before.notifications);
          if (connectedBefore.current || missed) catchUp(client);
          connectedBefore.current = true;
        } else if (before && counts.notifications > before.notifications) {
          void client.invalidateQueries({ queryKey: ["notifications"] });
        }
      };
    };
    connect();
    document.addEventListener("visibilitychange", connect);
    return () => {
      document.removeEventListener("visibilitychange", connect);
      source?.close();
    };
  }, [client]);
  return null;
}
