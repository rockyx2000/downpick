import { notFound } from "next/navigation";
import { AppError } from "./errors";

/** サービスの「見つからない」を、Next.js の 404 画面につなぐ。 */
export function orNotFound<T>(load: () => T): T {
  try {
    return load();
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }
}
