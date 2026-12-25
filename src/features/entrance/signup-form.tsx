"use client";

import { type FormEvent, useState } from "react";
import { signUpSchema } from "@/domain/schemas";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/ui/button";
import { TextField } from "@/ui/field";
import { authMessage } from "./auth-errors";

type Problem = {
  field: "name" | "username" | "email" | "password";
  message: string;
};

const fieldOf = (code = ""): Problem["field"] =>
  code.includes("USERNAME")
    ? "username"
    : code.includes("EMAIL") || code.includes("USER_ALREADY")
      ? "email"
      : "password";

export function SignupForm() {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const errorOf = (field: Problem["field"]) =>
    problem?.field === field ? problem.message : null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const checked = signUpSchema.safeParse({ name, username, email, password });
    if (!checked.success) {
      const [issue] = checked.error.issues;
      setProblem({
        field: issue.path[0] === "name" ? "name" : "username",
        message: issue.message,
      });
      return;
    }
    setBusy(true);
    setProblem(null);
    const { error } = await authClient.signUp.email({
      name: name.trim(),
      username,
      email: email.trim(),
      password,
    });
    if (!error) return window.location.assign("/welcome");
    setBusy(false);
    setProblem({ field: fieldOf(error.code), message: authMessage(error) });
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField
        label="名前"
        name="name"
        autoComplete="nickname"
        required
        maxLength={40}
        error={errorOf("name")}
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
      />
      <TextField
        label="ユーザー名"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        required
        maxLength={24}
        hint="半角の英小文字、数字、_ で3〜24文字"
        error={errorOf("username")}
        value={username}
        onChange={(event) =>
          setUsername(event.currentTarget.value.toLowerCase())
        }
      />
      <TextField
        label="メールアドレス"
        name="email"
        type="email"
        autoComplete="email"
        required
        hint="ログインに使います。確認メールは送りません。"
        error={errorOf("email")}
        value={email}
        onChange={(event) => setEmail(event.currentTarget.value)}
      />
      <TextField
        label="パスワード"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="8文字以上"
        error={errorOf("password")}
        value={password}
        onChange={(event) => setPassword(event.currentTarget.value)}
      />
      <Button type="submit" size="lg" className="w-full" busy={busy}>
        登録する
      </Button>
    </form>
  );
}
