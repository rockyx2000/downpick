import { hc } from "hono/client";
import type { ApiType } from "@/server/api";

/** 画面にそのまま出せるメッセージを持った失敗。 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function toApiError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null);
  const message =
    body &&
    typeof body === "object" &&
    "message" in body &&
    typeof body.message === "string"
      ? body.message
      : "通信に失敗しました。もう一度試してください。";
  return new ApiError(response.status, message);
}

/** 失敗をすべて ApiError にそろえた fetch。 */
export const checkedFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init).catch(() => {
    throw new ApiError(
      0,
      "サーバーにつながりません。起動しているか確認してください。",
    );
  });
  if (response.status === 401 && typeof window !== "undefined") {
    window.location.href = "/login";
  }
  if (!response.ok) throw await toApiError(response);
  return response;
};

/** 型つきのAPIクライアント。サーバーの経路定義から自動で型がつく。(ADR 0010) */
export const api = hc<ApiType>("/", { fetch: checkedFetch }).api;

export const mediaUrl = (id: string): string => `/api/media/${id}`;
export const thumbUrl = (id: string): string => `/api/media/${id}/thumb`;
