"use client";

import { AlertCircleIcon, FileTextIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { ArticleCard, useArticleActions } from "@/components/article-card";
import { useAuth } from "@/components/auth-provider";
import { SaveButton } from "@/components/save-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { parseDocument } from "@/lib/convert";
import { cn } from "@/lib/utils";
import { formatSavedDate, getSavedArticle, type SavedArticle } from "@/lib/saved-articles";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "missing" }
  | { status: "done"; article: SavedArticle };

// 정적 내보내기라 글마다 경로를 만들 수 없어 `?id=`로 글을 고릅니다. 접근 제어는 RLS가 맡습니다.
export function SavedArticleView() {
  const id = useSearchParams().get("id") ?? "";
  const { user, ready } = useAuth();
  // 토큰이 갱신될 때마다 user 객체가 새로 오므로 id로만 다시 불러올지 판단합니다.
  const userId = user?.id;
  const router = useRouter();
  const actions = useArticleActions();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    if (ready && !user) {
      router.replace(`/login?next=${encodeURIComponent(`/saved/view?id=${id}`)}`);
    }
  }, [ready, user, router, id]);

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const article = await getSavedArticle(id);
      setState(article ? { status: "done", article } : { status: "missing" });
    } catch {
      setState({ status: "error" });
    }
  }, [id]);

  useEffect(() => {
    if (!userId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 로그인 상태가 정해지면 글을 불러온다.
    void load();
  }, [userId, load]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-7 pb-12 sm:px-6">
      <Link href="/saved" className="text-sm text-muted-foreground hover:text-foreground">
        ← 저장한 글
      </Link>

      {state.status === "loading" ? (
        <Card className="mt-4 gap-0 py-0" aria-busy="true">
          <div className="border-b px-4 py-5 sm:px-6">
            <Skeleton className="mb-2.5 h-3.5 w-30" />
            <Skeleton className="mb-2.5 h-5.5 w-3/4" />
            <Skeleton className="h-3.5 w-56 max-w-full" />
          </div>
          <div className="px-4 py-5 sm:px-6">
            <Skeleton className="mb-2.5 h-3.5" />
            <Skeleton className="mb-2.5 h-3.5 w-[94%]" />
            <Skeleton className="h-3.5 w-[70%]" />
          </div>
        </Card>
      ) : null}

      {state.status === "missing" ? (
        <Alert className="mt-4">
          <FileTextIcon />
          <AlertTitle>이 글을 찾을 수 없습니다</AlertTitle>
          <AlertDescription>
            저장을 취소했거나 다른 계정에서 저장한 글일 수 있습니다.
            <div className="mt-2.5">
              <Link
                href="/saved"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "text-foreground")}
              >
                저장한 글 목록으로
              </Link>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}

      {state.status === "error" ? (
        <Alert variant="destructive" className="mt-4">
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

      {state.status === "done" ? (
        <SavedArticleCard article={state.article} actions={actions} />
      ) : null}
    </div>
  );
}

function SavedArticleCard({
  article,
  actions,
}: {
  article: SavedArticle;
  actions: ReturnType<typeof useArticleActions>;
}) {
  const doc = parseDocument(article.markdown);
  return (
    <ArticleCard
        markdown={article.markdown}
        doc={doc}
        requestedUrl={article.url}
        actions={actions}
        savedLabel={formatSavedDate(article.saved_at)}
        headerAction={
          <SaveButton
            url={article.url}
            markdown={article.markdown}
            doc={doc}
            initialSaved={article}
          />
        }
      />
  );
}
