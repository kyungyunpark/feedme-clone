"use client";

import { BookmarkIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import type { ParsedDocument } from "@/lib/convert";
import {
  deleteSavedArticle,
  findSavedArticleByUrl,
  restoreSavedArticle,
  saveArticle,
  type SavedArticle,
  type SavedArticleSummary,
} from "@/lib/saved-articles";

/** 결과 카드의 저장/저장됨 토글. 같은 URL은 계정에 하나만 저장됩니다. */
export function SaveButton({
  url,
  markdown,
  doc,
  initialSaved,
}: {
  url: string;
  markdown: string;
  doc: ParsedDocument;
  /** 이미 저장한 글을 보여 줄 때 넘기면 저장 여부를 다시 묻지 않습니다. */
  initialSaved?: SavedArticleSummary;
}) {
  const { user, ready } = useAuth();
  const userId = user?.id;
  const router = useRouter();
  const [saved, setSaved] = useState<SavedArticleSummary | null>(initialSaved ?? null);
  const [busy, setBusy] = useState(false);
  // 이 화면에서 취소한 글. 다시 저장하면 같은 id와 저장 시각으로 되돌려 주소가 유지됩니다.
  const [removed, setRemoved] = useState<SavedArticle | null>(null);

  useEffect(() => {
    if (initialSaved || !userId) return;
    let cancelled = false;
    findSavedArticleByUrl(url)
      .then((found) => {
        if (!cancelled) setSaved(found);
      })
      // 확인에 실패하면 저장 전으로 둡니다. 다시 저장하려 하면 오류 토스트로 알려 줍니다.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialSaved, userId, url]);

  async function run(task: () => Promise<void>, failure: string) {
    setBusy(true);
    try {
      await task();
    } catch {
      toast.error(failure, { description: "잠시 후 다시 시도해 주세요." });
    } finally {
      setBusy(false);
    }
  }

  // 로그아웃하면 이전 계정의 저장 상태를 보여 주지 않습니다.
  const isSaved = Boolean(user && saved);

  function onClick() {
    if (!user) {
      toast.info("로그인하면 글을 저장할 수 있습니다", {
        description: "저장한 글은 어느 기기에서나 다시 볼 수 있습니다.",
        action: { label: "로그인", onClick: () => router.push("/login") },
      });
      return;
    }

    if (saved) {
      const row = { ...saved, markdown };
      void run(async () => {
        await deleteSavedArticle(row.id);
        setSaved(null);
        setRemoved(row);
        toast.info("저장을 취소했습니다", {
          action: {
            label: "실행 취소",
            onClick: () =>
              void run(async () => {
                setSaved(await restoreSavedArticle(row));
                setRemoved(null);
              }, "되돌리지 못했습니다"),
          },
        });
      }, "저장을 취소하지 못했습니다");
      return;
    }

    void run(async () => {
      setSaved(
        removed
          ? await restoreSavedArticle(removed)
          : await saveArticle({ url, markdown, meta: doc.meta }),
      );
      setRemoved(null);
      toast.success("저장한 글에 추가했습니다", {
        action: { label: "목록 보기", onClick: () => router.push("/saved") },
      });
    }, "저장하지 못했습니다");
  }

  const label = isSaved ? "저장됨" : "저장";
  return (
    <Button
      variant={isSaved ? "secondary" : "outline"}
      size="sm"
      aria-label={label}
      aria-pressed={isSaved}
      disabled={!ready || busy}
      onClick={onClick}
    >
      <BookmarkIcon className={isSaved ? "fill-current" : undefined} />
      <span className="max-sm:hidden">{label}</span>
    </Button>
  );
}
