import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import { signUpSchema, usernameSchema } from "@/domain/schemas";
import { db } from "../db";
import { account, session, user, verification } from "../db/schema";

/**
 * 手元で動かす前提なので、localhost ならどのポートでも受け付ける。
 * 公開するときは BETTER_AUTH_URL に本番のURLを1つ入れる。(ADR 0012)
 */
const baseURL = process.env.BETTER_AUTH_URL ?? {
  allowedHosts: ["localhost", "localhost:*", "127.0.0.1", "127.0.0.1:*"],
  fallback: "http://localhost:3000",
  protocol: "http" as const,
};

export const auth = betterAuth({
  appName: "Downpick",
  baseURL,
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: { user, session, account, verification },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  user: {
    additionalFields: {
      role: { type: "string", input: false, defaultValue: "member" },
      isPrivate: { type: "boolean", input: false, defaultValue: false },
    },
  },
  // プロフィールの変更は PATCH /api/me だけで受ける。こちらは入力を検査しないので閉じる。(ADR 0037)
  disabledPaths: ["/update-user"],
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return;
      const checked = signUpSchema.safeParse(ctx.body);
      if (!checked.success) {
        const [issue] = checked.error.issues;
        throw new APIError("BAD_REQUEST", {
          code:
            issue.path[0] === "username"
              ? "INVALID_USERNAME"
              : "INVALID_SIGN_UP",
          message: issue.message,
        });
      }
      return { context: { body: checked.data } };
    }),
  },
  advanced: { cookiePrefix: "downpick" },
  telemetry: { enabled: false },
  plugins: [
    username({
      minUsernameLength: 3,
      maxUsernameLength: 24,
      usernameValidator: (value) => usernameSchema.safeParse(value).success,
    }),
    // Cookie を書くプラグインなので、必ず最後に置く
    nextCookies(),
  ],
});
