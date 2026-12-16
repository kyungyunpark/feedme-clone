"use client";

import { BookmarkIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { useAuth } from "@/components/auth-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const onSaved = usePathname().startsWith("/saved");

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/");
  }

  return (
    <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-2 sm:px-6">
      <Link href="/" className="flex items-center gap-2 text-[15px] font-semibold">
        <span className="grid size-6.5 place-items-center rounded-md bg-primary font-mono text-xs text-primary-foreground">
          M↓
        </span>
        {/* 좁은 화면에서는 저장한 글 링크까지 한 줄에 들어가도록 로고만 보입니다. */}
        <span className="max-sm:sr-only">URL to Markdown</span>
      </Link>
      <nav className="flex items-center gap-1">
        {ready && user && (
          <>
            <Link
              href="/saved"
              aria-label="저장한 글"
              aria-current={onSaved ? "page" : undefined}
              className={cn(buttonVariants({ variant: "ghost" }), onSaved && "bg-muted")}
            >
              <BookmarkIcon />
              <span className="max-sm:hidden">저장한 글</span>
            </Link>
            <Button variant="ghost" nativeButton={false} render={<Link href="/settings" />}>
              설정
            </Button>
            <Button variant="ghost" onClick={signOut}>
              로그아웃
            </Button>
          </>
        )}
        {ready && !user && (
          <Button variant="ghost" nativeButton={false} render={<Link href="/login" />}>
            로그인
          </Button>
        )}
        <ThemeToggle />
      </nav>
    </header>
  );
}
