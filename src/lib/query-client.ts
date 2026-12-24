import { isServer, QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api";

const create = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 10 * 60_000,
        // 読んでいる途中で並びが変わらないよう、戻ってきただけでは取り直さない
        refetchOnWindowFocus: false,
        retry: (count, error) =>
          count < 2 && !(error instanceof ApiError && error.status >= 400),
      },
    },
  });

let browserClient: QueryClient | undefined;

/** サーバーでは要求ごとに作り、ブラウザでは1つを使い回す。 */
export function getQueryClient(): QueryClient {
  if (isServer) return create();
  browserClient ??= create();
  return browserClient;
}
