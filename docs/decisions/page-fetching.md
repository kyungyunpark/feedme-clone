# 외부 웹 페이지 가져오기

## Decisions

- 사용자가 입력한 외부 URL의 본문은 브라우저에서 defuddle 호스팅 API(`https://defuddle.md/<URL>`)를 API 키 없이 호출해 가져옵니다. 응답은 YAML frontmatter(title, author, site, published, source 등)가 붙은 Markdown이며, 앱은 이 결과를 그대로 받아 씁니다.
- 브라우저에서 대상 사이트를 직접 `fetch`하거나, 앱 안에서 defuddle npm 패키지로 HTML을 파싱하지 않습니다.

## Boundaries

- 외부 페이지 본문 추출에만 적용합니다. 이 앱이 직접 소유한 데이터나 CORS를 허용하는 공개 API 호출은 이 결정과 무관합니다.
- API 키를 브라우저 코드에 넣는 것은 허용하지 않습니다. 정적 배포물에 넣은 키는 누구나 읽을 수 있습니다.

## Why

배포물에 서버가 없으므로([static-export](static-export.md)) 요청은 브라우저에서 나가야 합니다. 대부분의 사이트는 `Access-Control-Allow-Origin`을 보내지 않아 브라우저 직접 요청이 CORS에 막힙니다. defuddle.md는 defuddle 제작자가 운영하는 API로 서버에서 defuddle을 돌려 Markdown과 메타데이터를 돌려주고, `Access-Control-Allow-Origin: *`를 보내므로 서버나 프록시 없이 쓸 수 있습니다.

## Reconsider when

- defuddle.md가 키 없는 호출을 막거나, 무료 한도·rate limit 때문에 변환 실패가 눈에 띄게 늘어날 때
- defuddle.md 약관이 제3자 웹앱의 브라우저 호출을 금지할 때
- 서버 함수를 둘 수 있게 static-export 결정이 바뀔 때

## Still-rejected alternatives

- 공개 CORS 프록시로 HTML을 받고 브라우저에서 `defuddle/full`로 변환 — 무료 프록시가 불안정하고 사용자가 입력한 URL이 또 다른 제3자에게 넘어갑니다. 신뢰할 수 있는 자체 프록시가 생기면 다시 봅니다.
- 자체 서버 함수(Cloudflare Worker 등)에서 `defuddle/node`로 변환 — 가장 안정적이지만 서버 없이 배포한다는 결정과 충돌합니다. static-export를 재검토할 때 함께 봅니다.

## Evidence worth preserving

- 2026-12-16 확인: `curl -H "Origin: http://localhost:3000" https://defuddle.md/stephango.com/buy-wisely`가 키 없이 200, `Content-Type: text/markdown`, `Access-Control-Allow-Origin: *`, `Cache-Control: s-maxage=300`을 돌려줬습니다. rate limit 관련 응답 헤더는 없었습니다.
- 같은 날 stephango.com과 en.wikipedia.org는 `Origin` 헤더를 보낸 요청에 CORS 헤더를 돌려주지 않았습니다.
- 가격 페이지에는 "월 1,000회 무료"와 유료 요청 묶음($5/1,000회부터)만 있고, 무료 한도가 키 없는 호출에 적용되는지는 적혀 있지 않습니다.
- defuddle npm 0.19.13의 exports는 `.`, `./full`, `./node`이며, 라이브러리는 이미 받은 `Document`만 파싱하고 페이지를 직접 가져오지 않습니다.
- 같은 날 Reddit 목록 페이지처럼 로그인이나 봇 차단이 있는 사이트는 본문 없이 제목만 담긴 응답이 돌아왔습니다. 앱은 이 경우를 "추출할 본문이 없습니다"로 처리합니다.
