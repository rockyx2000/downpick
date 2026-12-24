/** 利用者にそのまま見せてよい失敗。それ以外の例外は 500 として隠す。 */
export class AppError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 413 | 415 | 429,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what: string) =>
  new AppError(404, `${what}が見つかりません。`);
export const forbidden = (message = "この操作はできません。") =>
  new AppError(403, message);
export const badRequest = (message: string) => new AppError(400, message);
