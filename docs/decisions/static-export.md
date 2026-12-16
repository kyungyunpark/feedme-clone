# 정적 사이트 배포

## Decisions

- 앱은 Next.js 정적 내보내기(`output: "export"`)로 빌드합니다. `bun run build` 결과물은 `out/` 폴더의 HTML/CSS/JS뿐이고, 배포 환경에 Node 서버를 두지 않습니다.
- `next/image`는 `images.unoptimized: true`로 원본 이미지를 그대로 내보냅니다.
- 데이터가 필요하면 빌드 시점에 Server Component에서 가져오거나, 브라우저에서 Client Component로 가져옵니다.

## Boundaries

- 로컬 개발 중 `bun dev`와 E2E 테스트의 `webServer`가 띄우는 개발 서버까지 막는 결정은 아닙니다. 배포 결과물에 서버가 없어야 한다는 결정입니다.
- 특정 정적 호스팅(GitHub Pages, Netlify 등)을 정한 결정이 아닙니다. 하위 경로에 배포하게 되면 그때 `basePath`를 추가합니다.

## Why

사용자가 서버 운영을 원하지 않습니다. 정적 내보내기를 쓰면 정적 파일만 올리는 호스팅에 배포할 수 있어서 서버를 관리하거나 비용을 낼 필요가 없습니다.

## Reconsider when

- Server Actions, `cookies()`, 요청을 읽는 Route Handler, ISR, rewrites/redirects/headers처럼 서버가 있어야 하는 기능이 꼭 필요해지면 다시 봅니다. `output: "export"` 상태에서는 이런 기능을 쓰면 `next dev`와 `next build`가 오류를 냅니다.

## Still-rejected alternatives

- Vercel 같은 서버 환경에 기본 출력으로 배포하는 방식: 기능은 더 많지만 사용자가 원하지 않는 서버 의존이 생깁니다.
