import { Suspense } from "react";

import { SavedArticleView } from "@/components/saved-article-view";

// 정적 내보내기에서 useSearchParams를 쓰는 화면은 Suspense 경계 안에 둬야 빌드됩니다.
export default function SavedArticlePage() {
  return (
    <main className="flex-1">
      <Suspense>
        <SavedArticleView />
      </Suspense>
    </main>
  );
}
