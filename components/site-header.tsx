"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAuth } from "@/components/auth-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function SiteHeader() {
  const { user, ready } = useAuth();
  const router = useRouter();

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
        URL to Markdown
      </Link>
      <nav className="flex items-center gap-1">
        {ready && user && (
          <>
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
