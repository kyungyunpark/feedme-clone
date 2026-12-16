// 저장한 글을 Supabase에서 읽고 쓰는 브라우저 전용 함수들.
// 접근 제어는 RLS가 맡습니다. 여기서는 본인 글만 돌아온다고 가정합니다.
import type { Frontmatter } from "@/lib/convert";
import { createClient } from "@/lib/supabase/client";

const TABLE = "saved_articles";

export type SavedArticleSummary = {
  id: string;
  url: string;
  title: string | null;
  site: string | null;
  domain: string | null;
  saved_at: string;
};

export type SavedArticle = SavedArticleSummary & { markdown: string };

export type SaveInput = { url: string; markdown: string; meta: Frontmatter };

export async function findSavedArticleByUrl(url: string): Promise<SavedArticleSummary | null> {
  const { data, error } = await createClient()
    .from(TABLE)
    .select("id, url, title, site, domain, saved_at")
    .eq("url", url)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveArticle({ url, markdown, meta }: SaveInput): Promise<SavedArticle> {
  return insert({
    url,
    markdown,
    title: meta.title || null,
    site: meta.site || null,
    domain: meta.domain || null,
  });
}

/** 실행 취소: 지운 글을 같은 id와 저장 시각으로 되돌려 주소와 목록 위치를 유지합니다. */
export async function restoreSavedArticle(article: SavedArticle): Promise<SavedArticle> {
  return insert(article);
}

async function insert(row: Partial<SavedArticle>): Promise<SavedArticle> {
  const { data, error } = await createClient()
    .from(TABLE)
    .insert(row)
    .select("id, url, title, site, domain, saved_at, markdown")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSavedArticle(id: string): Promise<void> {
  const { error } = await createClient().from(TABLE).delete().eq("id", id);
  if (error) throw error;
}

export async function listSavedArticles(): Promise<SavedArticleSummary[]> {
  const { data, error } = await createClient()
    .from(TABLE)
    .select("id, url, title, site, domain, saved_at")
    .order("saved_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function getSavedArticle(id: string): Promise<SavedArticle | null> {
  // uuid가 아닌 값을 보내면 Postgres가 형식 오류를 내므로, 찾을 수 없음으로 처리합니다.
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await createClient()
    .from(TABLE)
    .select("id, url, title, site, domain, saved_at, markdown")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** 저장한 날짜를 "2026년 12월 16일 저장"처럼 사용자 시간대로 보여 줍니다. */
export function formatSavedDate(savedAt: string): string {
  const date = new Intl.DateTimeFormat("ko-KR", { dateStyle: "long" }).format(new Date(savedAt));
  return `${date} 저장`;
}
