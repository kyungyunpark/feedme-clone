"use client";

import { AlertCircleIcon, BookmarkIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/components/auth-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  deleteSavedArticle,
  formatSavedDate,
  getSavedArticle,
  listSavedArticles,
  restoreSavedArticle,
  type SavedArticle,
  type SavedArticleSummary,
} from "@/lib/saved-articles";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "done"; items: SavedArticleSummary[] };

const byNewest = (a: SavedArticleSummary, b: SavedArticleSummary) =>
  b.saved_at.localeCompare(a.saved_at);

export function articleTitle(item: Pick<SavedArticleSummary, "title" | "domain" | "url">) {
  return item.title || item.domain || item.url;
}

// 정적 내보내기라 서버에서 막을 수 없습니다. 접근 제어는 RLS가 맡고, 이 화면은 로그인하지 않았다면 로그인으로 보냅니다.
export function SavedArticleList() {
  const { user, ready } = useAuth();
  // 토큰이 갱신될 때마다 user 객체가 새로 오므로 id로만 다시 불러올지 판단합니다.
  const userId = user?.id;
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    if (ready && !user) router.replace(`/login?next=${encodeURIComponent("/saved")}`);
  }, [ready, user, router]);

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      setState({ status: "done", items: await listSavedArticles() });
    } catch {
      setState({ status: "error" });
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 로그인 상태가 정해지면 목록을 불러온다.
    void load();
  }, [userId, load]);

  async function remove(item: SavedArticleSummary) {
    try {
      // 실행 취소로 되돌리려면 지우기 전에 전문을 받아 둬야 합니다.
      const full = await getSavedArticle(item.id);
      await deleteSavedArticle(item.id);
      setState((prev) =>
        prev.status === "done"
          ? { status: "done", items: prev.items.filter((i) => i.id !== item.id) }
          : prev,
      );
      toast.info("저장을 취소했습니다", {
        description: articleTitle(item),
        action: full
          ? { label: "실행 취소", onClick: () => void restore(full) }
          : undefined,
      });
    } catch {
      toast.error("저장을 취소하지 못했습니다", { description: "잠시 후 다시 시도해 주세요." });
    }
  }

  async function restore(full: SavedArticle) {
    try {
      const { markdown, ...back } = await restoreSavedArticle(full);
      void markdown;
      setState((prev) =>
        prev.status === "done"
          ? { status: "done", items: [...prev.items, back].sort(byNewest) }
          : prev,
      );
    } catch {
      toast.error("되돌리지 못했습니다", { description: "잠시 후 다시 시도해 주세요." });
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-7 pb-12 sm:px-6">
      <section className="mb-5">
        <h1 className="font-heading text-[22px] leading-tight font-semibold tracking-tight sm:text-[26px]">
          저장한 글
          {state.status === "done" && state.items.length > 0 ? (
            <span className="ml-1.5 text-base font-normal text-muted-foreground">
              {state.items.length}
            </span>
          ) : null}
        </h1>
        <p className="mt-1.5 text-muted-foreground">
          변환해서 저장한 글을 최근에 저장한 순서로 보여 줍니다.
        </p>
      </section>

      {state.status === "loading" ? (
        <div className="divide-y rounded-xl border" aria-busy="true">
          {["w-3/4", "w-5/6", "w-2/3"].map((width) => (
            <div key={width} className="px-4 py-4">
              <Skeleton className={`mb-2 h-4 ${width}`} />
              <Skeleton className="h-3.5 w-48 max-w-full" />
            </div>
          ))}
        </div>
      ) : null}

      {state.status === "error" ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>저장한 글을 불러오지 못했습니다</AlertTitle>
          <AlertDescription>
            네트워크 연결을 확인한 뒤 다시 시도해 주세요.
            <div className="mt-2.5">
              <Button variant="outline" size="sm" className="text-foreground" onClick={() => void load()}>
                다시 시도
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}

      {state.status === "done" && state.items.length === 0 ? (
        <Empty className="rounded-xl border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookmarkIcon />
            </EmptyMedia>
            <EmptyTitle>아직 저장한 글이 없습니다</EmptyTitle>
            <EmptyDescription>
              페이지를 변환한 뒤 결과 카드의 저장 버튼을 누르면 여기에 모입니다.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
              페이지 변환하러 가기
            </Link>
          </EmptyContent>
        </Empty>
      ) : null}

      {state.status === "done" && state.items.length > 0 ? (
        <ul className="divide-y rounded-xl border bg-card">
          {state.items.map((item) => {
            const title = articleTitle(item);
            const siteLine = [item.site, item.domain]
              .filter((v, i, all): v is string => Boolean(v) && all.indexOf(v) === i)
              .join(" · ");
            return (
              <li key={item.id} className="relative flex items-start gap-3 px-4 py-3.5 hover:bg-muted/60">
                <Link
                  href={`/saved/view?id=${item.id}`}
                  className="min-w-0 flex-1 after:absolute after:inset-0"
                >
                  <span className="line-clamp-2 leading-snug font-semibold">{title}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted-foreground">
                    {siteLine ? (
                      <>
                        <span>{siteLine}</span>
                        <span aria-hidden="true">·</span>
                      </>
                    ) : null}
                    <span>{formatSavedDate(item.saved_at)}</span>
                  </span>
                </Link>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="relative z-1 text-muted-foreground hover:text-destructive"
                  aria-label={`${title} 저장 취소`}
                  title="저장 취소"
                  onClick={() => void remove(item)}
                >
                  <Trash2Icon />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
