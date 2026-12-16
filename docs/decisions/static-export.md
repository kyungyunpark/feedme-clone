# 정적 사이트 배포

## Decisions

- 앱은 Next.js 정적 내보내기(`output: "export"`)로 빌드합니다. `bun run build` 결과물은 `out/` 폴더의 HTML/CSS/JS뿐이고, 배포 환경에 Node 서버를 두지 않습니다.
- `next/image`는 `images.unoptimized: true`로 원본 이미지를 그대로 내보냅니다.
- 데이터가 필요하면 빌드 시점에 Server Component에서 가져오거나, 브라우저에서 Client Component로 가져옵니다.
- 인증(Supabase 이메일/비밀번호)도 이 결정 안에서 브라우저에서만 처리합니다. `@supabase/supabase-js`의 브라우저 클라이언트가 세션을 localStorage에 두고, 쿠키 기반 `@supabase/ssr`과 proxy(세션 갱신)는 쓰지 않습니다.
- `/settings` 같은 로그인 전용 화면은 클라이언트에서 로그인 여부를 보고 `/login`으로 보냅니다. 이는 화면 편의일 뿐이고, 데이터 접근 제어는 Supabase RLS가 맡습니다.

## Boundaries

- 로컬 개발 중 `bun dev`와 E2E 테스트의 `webServer`가 띄우는 개발 서버까지 막는 결정은 아닙니다. 배포 결과물에 서버가 없어야 한다는 결정입니다.
- 특정 정적 호스팅(GitHub Pages, Netlify 등)을 정한 결정이 아닙니다. 하위 경로에 배포하게 되면 그때 `basePath`를 추가합니다.

## Why

사용자가 서버 운영을 원하지 않습니다. 정적 내보내기를 쓰면 정적 파일만 올리는 호스팅에 배포할 수 있어서 서버를 관리하거나 비용을 낼 필요가 없습니다.

## Reconsider when

- 서버에서 검증한 사용자 신원으로 페이지 접근을 막아야 하는 요구가 생기면 다시 봅니다. 쿠키 세션 갱신과 서버 측 검증은 서버가 있어야 합니다.
- Server Actions, `cookies()`, 요청을 읽는 Route Handler, ISR, rewrites/redirects/headers처럼 서버가 있어야 하는 기능이 꼭 필요해지면 다시 봅니다. `output: "export"` 상태에서는 이런 기능을 쓰면 `next dev`와 `next build`가 오류를 냅니다.

## Still-rejected alternatives

- Vercel 같은 서버 환경에 기본 출력으로 배포하는 방식: 기능은 더 많지만 사용자가 원하지 않는 서버 의존이 생깁니다.
- 로그인 때문에 서버 배포로 전환해 쿠키 기반 SSR 인증을 쓰는 방식: `/settings`를 서버에서 막을 수 있지만, 서버 운영을 원하지 않는다는 결정과 충돌합니다. 위 재검토 조건이 충족되면 다시 고려합니다.
