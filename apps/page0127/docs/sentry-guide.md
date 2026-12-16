# Sentry 운영 가이드

## 1. Sentry가 하는 일

사이트에서 에러가 터지면 사용자가 알려주지 않아도 자동으로 기록해두는 서비스다. 언제·어디서·어떤 코드에서 터졌는지가 남는다.

## 2. ⚠️ 환경 필터는 `vercel-production`

**가장 먼저 확인할 것.** Sentry 화면 상단 환경 필터에서 `production`을 고르면 **0건**이 나온다. 그런 이름의 환경이 없기 때문이다.

```
development         로컬 개발 서버(npm run dev)에서 난 것 — 볼 필요 없음
vercel-production   진짜 운영 ★ 이것을 골라야 한다
```

Vercel 연동이 자동으로 붙인 이름이다.

## 3. 화면 용어

| 영어 | 뜻 |
|---|---|
| Issue | 같은 종류의 에러를 묶은 그룹. 목록에서 보는 단위 |
| Event | 실제 발생 1건. "32 events" = 32번 터짐 |
| Stack trace | 에러까지 거쳐온 함수 호출 경로. 파일명·줄번호가 여기 있다 |
| Breadcrumbs | 에러 직전의 클릭·이동·네트워크 기록. 재현할 때 쓴다 |
| Culprit | 이슈 제목 아래 회색 글씨. 대략적인 발생 위치 |
| Level | 심각도. fatal > error > warning > info |
| Unresolved | 미해결. 기본 필터 |
| Resolve | 고쳤다고 표시. 다시 터지면 Regression(재발)으로 올라온다 |
| Unhandled | 코드가 잡지 못하고 터져나간 에러. 대개 더 심각하다 |

## 4. 판정 규칙

어드민 `/admin/errors`가 자동으로 매기는 등급이다. 위에서부터 순서대로 평가한다.

| 순서 | 조건 | 화면 섹션 |
|---|---|---|
| 1 | 환경이 `vercel-production`이 아님 | 목록에서 제외 |
| 2 | 노이즈 패턴 매칭 | 무시해도 되는 것 |
| 3 | 메시지에 한글 포함 | 로그성 |
| 4 | 마지막 발생이 7일 이전 | 잠잠해짐 |
| 5 | 24시간 내 발생 / 3일 이상 지속 / fatal | 지금 고치세요 |
| 6 | 나머지 | 지켜보세요 |

### 3번이 한글로 판정하는 이유

이 프로젝트의 `console.error` 95곳 중 84곳이 한글 메시지다(`도서 검색 실패:` 등). 반면 런타임과 라이브러리가 내는 진짜 크래시 메시지는 전부 영어다. 그래서 한글 포함 여부가 "우리가 의도적으로 남긴 로그"의 판별식이 된다.

> **관례:** 로그 메시지는 한글로 쓴다. 영어로 쓰기 시작하면 이 규칙이 무너져 진짜 크래시와 섞인다.

### 4번이 필요한 이유

고쳐놓고 Sentry에서 Resolve를 안 누르면 목록에 계속 남는다. 실제로 2026-07-23의 `/settings` 두 건이 그랬다. 이 등급은 화면이 대신 정리를 재촉하게 한다.

### 해결 기록

Resolve 하면 이슈가 목록에서 사라지므로, 원인과 해결은 `src/features/admin-errors/lib/resolutions.ts` 에 남긴다. 해결 PR 에서 배열 맨 앞에 한 건을 추가하면 `/admin/errors` 하단 "해결 기록"에 보인다.

## 5. 스택 트레이스에서 우리 코드 찾기

대부분의 프레임은 라이브러리 내부라 볼 필요가 없다. 이렇게 읽는다.

1. Sentry가 강조 표시한 **In App** 프레임을 먼저 본다
2. 경로가 `app:///_next/...`면 우리 앱 코드다. 소스맵이 올라가 있으면 원본 파일명(`src/features/...`)까지 보인다
3. `node:internal/...`이나 `node_modules/...`는 건너뛴다

## 6. 이 프로젝트 특유의 함정

**(1) 서버의 `console.error`가 전부 이슈가 된다**

`sentry.server.config.ts`의 `captureConsoleIntegration({ levels: ['error'] })` 때문이다. 크래시가 아닌 로그도 이슈로 접수되므로, 목록에서 "로그성"이 많이 보이는 건 정상이다.

**(2) 영향 사용자 수를 믿을 수 없다**

`dataCollection.userInfo: false`로 개인정보를 수집하지 않는다. 그래서 `userCount`가 대부분 0이다. **의도된 설정이므로 바꾸지 않는다.** 우선순위는 발생 횟수와 지속 일수로 판단한다.

**(3) 로컬 개발 에러가 섞여 들어온다**

`npm run dev` 중 난 에러도 Sentry로 간다. 2026-07-25 기준 전체 9건 중 6건이 이것이었다. 환경 필터로 걸러 보면 되지만, 전송 자체를 막는 것이 근본 해결이다(후속 작업).

## 7. 주간 5분 점검

```
1. /admin/errors 접속
2. "지금 고치세요" → 있으면 그 주에 처리
3. "잠잠해짐" → Sentry에서 Resolve 눌러 정리
4. "로그성" / "무시해도 되는 것" → 평소엔 펼치지 않는다
```

## 8. 공개 서재와 책 상세의 Supabase 조회 지연

배포 후 Vercel Runtime Logs에서 `supabase_fetch`를 찾는다. 공개 서재와 책 상세의 Node 렌더에서 Supabase REST 호출이 2초 이상 걸리거나 시간 초과·전송 오류·429·5xx를 만나면, 재시도를 포함한 호출 결과를 경고 한 줄로 남긴다.

```text
[db-timeout] supabase_fetch {"requestId":"8ca1bf6e-b9b8-4c2b-9748-3864e22c4691","route":"/[username]","phase":"content","renderStartedAt":"2026-12-16T14:02:22.100Z","release":"0000111122223333444455556666777788889999","query":"library_books","method":"GET","retried":true,"outcome":"http_success","attempts":[{"number":1,"startedAt":"2026-12-16T14:02:22.300Z","elapsedMs":5001,"timeoutMs":5000,"outcome":"timeout"},{"number":2,"startedAt":"2026-12-16T14:02:27.302Z","elapsedMs":183,"timeoutMs":3000,"outcome":"http_success","status":200,"sbRequestId":"019b2b51-0f22-7ec9-8511-2878caa5549c"}]}
```

1. Sentry 오류 이벤트의 `supabase_render_id` 태그나 Vercel 경고의 `requestId`를 복사해 같은 값으로 검색한다. Vercel에서 복구된 재시도도 확인할 수 있다. `route`, `phase`, `query`와 UTC 시각을 비교하면 같은 렌더에서 병렬로 실패한 조회를 확인할 수 있다. 배포 커밋은 `release`와 Vercel Deployment 상세에서 확인한다.
2. Vercel 요청의 Function Duration과 각 시도의 `elapsedMs`를 확인한다. 전자는 Vercel 함수 실행 시간이고 후자는 앱이 fetch 응답 헤더나 오류를 기다린 시간이다. 병렬 시도는 시간이 겹친다. 화면 HTTP 200과 내부 `outcome: "timeout"`도 함께 나올 수 있다. [Vercel Runtime Logs](https://vercel.com/docs/logs/runtime)
3. `sbRequestId`가 있으면 Supabase API Gateway 로그의 요청 ID로 해당 시도를 찾는다. 위 예시는 두 번째 시도와 일치한다. ID가 없으면 시각·조회 종류로 후보만 좁힌다. 앱에 응답 헤더가 없었다는 사실만으로 게이트웨이 도달 여부나 지연 원인을 판정할 수 없다. [Supabase 요청 ID 대조](https://supabase.com/docs/guides/observability/advanced-log-filtering#correlate-requests)

`outcome`은 타임아웃 래퍼의 마지막 fetch 결과다. 응답 본문 다운로드·SDK의 별도 재시도·Postgres 실행 시간·화면 렌더 결과는 각자 추가 근거가 필요하다. 진단 범위는 두 화면의 타임아웃 적용 REST 호출이다. Auth, 관리자 클라이언트, 다른 경로와 이미 캐시된 조회는 이 로그 범위 밖이다.
