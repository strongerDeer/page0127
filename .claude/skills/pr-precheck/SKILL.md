---
name: pr-precheck
description: page0127 PR을 올리거나 머지하기 전에 반드시 쓴다. 영향 범위·자동 검사·폰/PC 화면·공통 화면 회귀·성능·지난 사고 목록 6단계를 돌리고 결과 표를 PR 본문에 남긴다.
---

# 머지 전 점검 (pr-precheck)

HJ 결정(2026-12-01): 운영 배포는 **하루 저녁 1번**. 확인하려고 1→2를 누르지 않는다.
그러려면 배포 **전에** 다 봐야 한다. 이 스킬은 앱 코드(`apps/page0127`, `packages/*`)를
바꾸는 PR마다 돌린다. 문서·워크플로만 바꾼 PR은 1·2단계만 한다.

결과는 "확인함"이라는 말이 아니라 **증거**(명령 결과, 캡처, 숫자)로 남긴다.
못 한 단계는 "못 함 + 이유"로 적는다. 빈칸으로 두거나 했다고 쓰지 않는다.

## 1. 영향 범위 (사이드 이펙트)

바꾼 export(함수·컴포넌트·훅·타입·CSS 클래스·DB 열)를 쓰는 곳을 전부 찾는다.

```bash
git diff --name-only origin/main...HEAD
# 바꾼 이름마다
grep -rn "바꾼이름" apps/page0127 packages --include=*.ts --include=*.tsx | grep -v node_modules
```

- 쓰는 곳이 바꾼 화면 밖에도 있으면 그 화면을 3단계 캡처 목록에 넣는다.
- 공통 컴포넌트(`packages/ui`, `shared/`)를 바꿨으면 4단계 공통 화면을 꼭 본다.

## 2. 자동 검사

```bash
npm run lint && npm run type-check && npm run test
```

앱 코드를 바꿨으면 빌드까지: `OPENAI_API_KEY=dummy npm run build -w page0127`.
실패하면 고치고 **실패한 것만** 다시 돌린다.

## 3. 바뀐 화면: 폰·PC, 라이트·다크

운영 모드로 띄운 뒤(`next build` → `next start`) 캡처한다. dev 서버로 찍지 않는다.

```bash
node scripts/precheck-shots.mjs http://localhost:3002 /바뀐/경로 --out /tmp/precheck
```

- 폰 390px·PC 1280px × 라이트·다크 = 경로당 4장. 콘솔 에러·HTTP 에러·가로 넘침을 같이 센다.
- 캡처는 **직접 열어 본다**. 글자 겹침, 잘림, 버튼 가림, 빈 영역, 다크 모드 대비를 확인한다.
- 클릭·입력·스크롤로 바뀌는 상태(모달, 펼치기, 빈 상태, 에러 상태, 긴 텍스트)도 찍는다.
- 로그인이 필요한 화면을 클라우드에서 못 띄우면 HJ 맥 미리보기로 넘긴다(아래 "HJ 맥 미리보기").

## 4. 공통 화면 회귀 (다른 버그)

바꾼 곳과 상관없어 보여도 아래 5곳은 매번 찍는다. 회귀는 늘 "상관없어 보이는 곳"에서 났다.

```bash
node scripts/precheck-shots.mjs http://localhost:3002 / /books/all /sentence /typing/little-prince /blog --out /tmp/precheck-common
```

추가로 `/sitemap.xml`·`/robots.txt`·`/rss.xml` 이 200인지 `curl -s -o /dev/null -w '%{http_code}'` 로 본다.

## 5. 성능

- 바뀐 페이지를 Lighthouse 모바일 1회 (`packages/quality` 의 lighthouse) 로 재서 LCP·CLS·TBT를 main 과 비교한다.
- 새 이미지: 형식(WebP/AVIF)·크기(첫 화면 그림 200KB 넘으면 ⚠️)·`next/image` 사용 여부.
- 새 라이브러리: 클라이언트 번들에 들어가는지, 들어가면 크기. 서버 전용이면 `server-only`.
- 첫 화면에 opacity 등장 애니메이션·그림 교체를 넣었으면 LCP가 늦어진다(#627→#632).

## 6. 지난 사고 목록

해당하면 확인하고, 새 사고가 나면 **이 목록에 한 줄 추가하는 PR**을 같이 올린다.

| 바꾼 것 | 확인할 것 | 사고 |
| --- | --- | --- |
| `unstable_cache` 로 감싼 함수의 반환 모양 | 캐시 열쇠 버전 올림 (배포 뒤에도 옛 캐시가 남는다) | #638→#648 sitemap 500 |
| `profiles` 에 새 열 | 마이그레이션에 `grant select (열)` | #623 스위치 꺼짐 |
| 마이그레이션 추가 | `EXPECTED_MIGRATION_VERSION` 올림, PR에 "dev→운영 db push 후 머지" 명시, 번호 충돌 | #224 |
| 외부 스크립트·새 요청 주소 | CSP `connect-src`·`script-src` | #605·#607 |
| 첫 화면 그림·애니메이션 | LCP 회귀 (5단계) | #627→#632 |
| 고정·떠 있는 버튼, 언어·토글 단추 | 폰에서 다른 요소를 가리지 않는지 | #646→#651 |
| 아이폰 공유·저장 (`navigator.share`) | https 필요 → 커밋 메시지 `[preview]` 로 Vercel 링크 | #610·#612 |
| 사이트맵·메타·OG | `/sitemap.xml` 200, OG 그림 실제로 열리는지 | #630 |
| 서버 컴포넌트가 `'use client'` 파일의 **상수·함수**를 import | 문자열이 아니라 클라이언트 참조가 온다 → 공유 값은 `'use client'` 없는 파일로. 유닛 테스트·Storybook 은 경계가 없어 못 잡으니 운영 빌드 HTML 로 확인 | #661 띠지 버튼 안 보임 |

## PR 본문에 남기는 표

```markdown
## 머지 전 점검
| 항목 | 결과 |
| --- | --- |
| 영향 범위 | BookCard 쓰는 곳 4곳 (서재·홈·책 상세·검색) |
| 자동 검사 | ✅ lint·type·test·build |
| 바뀐 화면 | ✅ /library 폰·PC·다크 4장, 콘솔 에러 0 |
| 공통 5화면 | ✅ 변화 없음 / ⚠️ 무엇 |
| 성능 | /library LCP 2.1s → 2.0s |
| 사고 목록 | 해당 없음 / ⚠️ 무엇 → 어떻게 함 |
| HJ가 볼 것 | 맥 미리보기에서 폰으로 /library "모두 보기" 눌러 보기 |
```

"HJ가 볼 것"은 **2~3개, 누를 것까지** 적는다. 사람 눈이 꼭 필요한 것만.

**머지 순서 (HJ 결정 2026-12-01):**
- "HJ가 볼 것"이 **없으면**(Claude 점검으로 끝남) → 바로 머지해도 된다.
- "HJ가 볼 것"이 **있으면** → 머지 **전에** HJ가 맥에서 `pv <PR 브랜치>` 로 보고 머지한다.
  PR 링크와 함께 "맥에서 `pv <브랜치>` 로 확인 후 머지해 주세요"를 답장에 적는다.
- 저녁 1→2 전에는 `pv`(main)로 그날 머지분을 한 번 훑는다.

## HJ 맥 미리보기

HJ 맥에서 `pv`(main) 또는 `pv <브랜치>` 를 치면 — ~/.zshrc 함수: ~/stronger/0127 로 가서
fetch → checkout → `pull --ff-only` → `bash scripts/preview-prod.sh --phone` — 같은 와이파이 폰에서
`http://<맥 IP>:3002` 로 본다(빌드비 0원). 로그인 뒤 화면은 로그인 화면의
「테스트 계정으로 로그인 (로컬 전용)」으로 들어간다(.env.local 의 LOCAL_TEST_LOGIN_EMAIL 계정).
먼저 챙길 것: Docker Desktop 켜짐 → `supabase start` → 새 마이그레이션이 있으면 `supabase migration up`
(로컬 DB에 새 테이블이 없으면 "잠깐 문제가 생겼어요" 화면이 뜬다). PR 브랜치에 push 했고 맥 미리보기가 떠 있으면
묻지 말고 맥에서 pull 후 다시 띄워 둔다. 폰 공유 시트·저장처럼 https 가 필요한 것만
커밋 메시지에 `[preview]` 를 넣어 Vercel 미리보기 링크를 만든다(빌드 1번 ≈ $0.07).

## 하지 않는 것

- 확인하려고 "1. 스테이징 → 2. 운영"을 누르게 하지 않는다. 운영 배포는 저녁 1번.
- 배포 후 발견한 문제는 장애(500·로그인 불가·데이터 손실)가 아니면 다음 날 저녁 배포에 싣는다.
