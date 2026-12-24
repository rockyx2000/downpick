/** Better Auth の英語のエラーを、次に何をすればいいかがわかる日本語にする。 */
const MESSAGES: Record<string, string> = {
  INVALID_USERNAME_OR_PASSWORD: "ユーザー名かパスワードが違います。",
  INVALID_EMAIL_OR_PASSWORD: "メールアドレスかパスワードが違います。",
  INVALID_EMAIL: "メールアドレスの形が正しくありません。",
  INVALID_USERNAME:
    "ユーザー名は半角の英小文字、数字、_ で3〜24文字にしてください。",
  USERNAME_TOO_SHORT: "ユーザー名は3文字以上にしてください。",
  USERNAME_TOO_LONG: "ユーザー名は24文字までです。",
  USERNAME_IS_ALREADY_TAKEN:
    "このユーザー名はもう使われています。別の名前にしてください。",
  USER_ALREADY_EXISTS:
    "このメールアドレスは登録済みです。ログインしてください。",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "このメールアドレスは登録済みです。ログインしてください。",
  PASSWORD_TOO_SHORT: "パスワードは8文字以上にしてください。",
  PASSWORD_TOO_LONG: "パスワードが長すぎます。128文字までにしてください。",
};

export function authMessage(error: { code?: string; status?: number }): string {
  if (error.status === 429) return "回数が多すぎます。少し待ってください。";
  return (
    MESSAGES[error.code ?? ""] ??
    "うまくいきませんでした。もう一度試してください。"
  );
}
