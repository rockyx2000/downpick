"use client";

import { type FormEvent, useState } from "react";
import { toApiError } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/ui/button";
import { TextField } from "@/ui/field";
import { authMessage } from "./auth-errors";

/** 前の人のキャッシュを残さないよう、出入りのときは画面ごと読み直す。 */
const enter = () => window.location.assign("/");

export function DemoButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/demo-login", { method: "POST" });
      if (!response.ok) throw await toApiError(response);
      enter();
    } catch (cause) {
      setBusy(false);
      setError(
        cause instanceof Error ? cause.message : "デモに入れませんでした。",
      );
    }
  };
  return (
    <div className="mb-8">
      <Button size="lg" className="w-full" busy={busy} onClick={start}>
        デモで入る
      </Button>
      <p
        role={error ? "alert" : undefined}
        className={`mt-2 text-13 ${error ? "text-danger" : "text-ink-2"}`}
      >
        {error ?? "投稿やリフが入った「アキ」のアカウントで、すぐ触れます。"}
      </p>
    </div>
  );
}

export function LoginForm() {
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = id.includes("@")
      ? await authClient.signIn.email({ email: id.trim(), password })
      : await authClient.signIn.username({
          username: id.trim().toLowerCase(),
          password,
        });
    if (!result.error) return enter();
    setBusy(false);
    setError(authMessage(result.error));
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField
        label="ユーザー名かメールアドレス"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        required
        value={id}
        onChange={(event) => setId(event.currentTarget.value)}
      />
      <TextField
        label="パスワード"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        error={error}
        onChange={(event) => setPassword(event.currentTarget.value)}
      />
      <Button type="submit" variant="outline" className="w-full" busy={busy}>
        ログイン
      </Button>
    </form>
  );
}
