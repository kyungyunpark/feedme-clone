"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { safeNextPath } from "@/lib/safe-next-path";
import { createClient } from "@/lib/supabase/client";

type Mode = "sign-in" | "sign-up";

const COPY = {
  "sign-in": {
    title: "로그인",
    description: "이메일과 비밀번호로 로그인합니다.",
    submit: "로그인",
    pending: "로그인하는 중...",
    switchText: "계정이 없으신가요?",
    switchLabel: "회원가입",
    switchHref: "/sign-up",
  },
  "sign-up": {
    title: "회원가입",
    description: "이메일과 비밀번호로 계정을 만듭니다.",
    submit: "가입하기",
    pending: "가입하는 중...",
    switchText: "이미 계정이 있으신가요?",
    switchLabel: "로그인",
    switchHref: "/login",
  },
} as const;

export function AuthForm({ mode }: { mode: Mode }) {
  const copy = COPY[mode];
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (mode === "sign-up" && password !== repeatPassword) {
      setError("비밀번호가 서로 다릅니다.");
      return;
    }

    setPending(true);
    const supabase = createClient();
    const { data, error } =
      mode === "sign-in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });

    if (error) {
      setError(error.message);
      setPending(false);
      return;
    }
    // 이메일 확인을 끄면 가입 응답에 세션이 들어 있어 바로 로그인된 상태입니다.
    if (!data.session) {
      setError("가입은 됐지만 로그인되지 않았습니다. 이메일 확인 설정을 점검해 주세요.");
      setPending(false);
      return;
    }

    const next = new URLSearchParams(window.location.search).get("next");
    router.push(safeNextPath(next, "/"));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.title}</CardTitle>
        <CardDescription>{copy.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate={false}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="email">이메일</FieldLabel>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="password">비밀번호</FieldLabel>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            {mode === "sign-up" && (
              <Field>
                <FieldLabel htmlFor="repeat-password">비밀번호 확인</FieldLabel>
                <Input
                  id="repeat-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={repeatPassword}
                  onChange={(e) => setRepeatPassword(e.target.value)}
                />
              </Field>
            )}
            <FieldError>{error}</FieldError>
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? copy.pending : copy.submit}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {copy.switchText}{" "}
              <Link href={copy.switchHref} className="text-foreground underline underline-offset-4">
                {copy.switchLabel}
              </Link>
            </p>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
