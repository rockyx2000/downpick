import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import {
  createConversationSchema,
  cursorSchema,
  sendMessageSchema,
} from "@/domain/schemas";
import type { AppEvent } from "@/domain/types";
import { isSessionActive } from "../auth/viewer";
import { subscribe } from "../events";
import * as messages from "../services/messages";
import * as notifications from "../services/notifications";
import { type AppEnv, ok, valid } from "./context";

const HEARTBEAT_MS = 25_000;

export const talkRoutes = new Hono<AppEnv>()
  .get("/events", (c) => {
    const { viewer, sessionId } = c.var;
    // 途中のプロキシや圧縮でイベントが溜め込まれないようにする
    c.header("Cache-Control", "no-cache, no-transform");
    c.header("X-Accel-Buffering", "no");
    return streamSSE(c, async (stream) => {
      const send = (event: AppEvent) =>
        stream.writeSSE({ data: JSON.stringify(event) });
      const unsubscribe = subscribe(viewer.id, (event) => {
        // ログアウトしたあとは、つながったままでも届けない。(ADR 0039)
        if (isSessionActive(sessionId)) void send(event);
      });
      stream.onAbort(unsubscribe);
      await send({
        type: "unread",
        counts: notifications.unreadCounts(viewer.id),
      });
      while (!stream.aborted && isSessionActive(sessionId)) {
        await stream.sleep(HEARTBEAT_MS);
        await stream.write(": ping\n\n");
      }
      unsubscribe();
    });
  })
  .get("/notifications", valid("query", cursorSchema), (c) =>
    c.json(
      notifications.listNotifications(
        c.var.viewer.id,
        c.req.valid("query").cursor,
      ),
      200,
    ),
  )
  .put("/notifications/read", (c) =>
    c.json(notifications.markNotificationsRead(c.var.viewer.id), 200),
  )
  .get("/conversations", (c) =>
    c.json(messages.listConversations(c.var.viewer), 200),
  )
  .post("/conversations", valid("json", createConversationSchema), (c) =>
    c.json(messages.openConversation(c.var.viewer, c.req.valid("json")), 200),
  )
  .get("/conversations/:id/messages", valid("query", cursorSchema), (c) =>
    c.json(
      messages.listMessages(
        c.var.viewer,
        c.req.param("id"),
        c.req.valid("query").cursor,
      ),
      200,
    ),
  )
  .post("/conversations/:id/messages", valid("json", sendMessageSchema), (c) =>
    c.json(
      messages.sendMessage(
        c.var.viewer,
        c.req.param("id"),
        c.req.valid("json"),
      ),
      200,
    ),
  )
  .put("/conversations/:id/read", (c) =>
    c.json(messages.markConversationRead(c.var.viewer, c.req.param("id")), 200),
  )
  .delete("/conversations/:id/membership", (c) => {
    messages.leaveConversation(c.var.viewer, c.req.param("id"));
    return c.json(ok, 200);
  });
