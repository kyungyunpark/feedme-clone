// 로그인 뒤 이동할 `next` 경로를 앱 내부 경로로만 제한합니다(오픈 리다이렉트 방지).
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return fallback;
  }
  return next;
}
