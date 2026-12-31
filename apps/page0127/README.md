# page0127

프로젝트 전체 소개는 [루트 README](../../README.md) 참고. 이 문서는 이 앱을 로컬에서 실행·개발할 때
필요한 정보만 다룸.

## 개발 서버 실행

```bash
npm run dev
```

## 스크립트

```bash
npm run lint          # eslint
npm run lint:fix      # eslint --fix
npm run format        # prettier --write
npm run format:check  # prettier --check
npm run type-check    # tsc --noEmit
npm run test:e2e      # playwright (E2E 테스트)
npm run analyze       # 번들 분석 (next experimental-analyze)
```

## 책 검색·페이지 이동 검수

서점 검색이나 검색 목록의 페이지 이동을 변경할 때는 아래 항목을 검수한다.

- 화면에 남는 도서가 0·1·8·9·10·11권일 때 첫 쪽, 마지막 쪽, 이전·다음 버튼을 확인한다. 페이지 크기가
  다른 화면은 해당 경계의 앞뒤 한 권도 확인한다.
- ISBN이 없거나 같은 ISBN이 여러 쪽에 있는 결과, 기존 도서가 많이 제외되는 결과를 검수한다. 다른
  ISBN의 판본과 화면별 검색 범위는 유지한다.
- 중간 또는 마지막 원본 쪽이 전부 걸러지는 경우, 지연과 오류 및 조회 제한에 걸린 경우를 검수한다.
  이미 확인한 결과가 유지되고, 확인을 더 할 수 있는 경우에는 빈 검색이나 끝으로 표시하지 않는지
  본다.
- 이전·다음 이동 후 새 검색어를 입력하고, 응답보다 빠르게 연속 입력했을 때 새 검색의 첫 쪽이
  열리는지 확인한다. 책 고르기 화면은 PC·모바일에서 기존 선택과 이어가기 동작도 확인한다.
- 첫 화면, 다음 쪽, 이미 방문한 쪽으로 복귀할 때의 서점 API 호출 횟수와 응답 시간을 변경 전후 동일한
  조건에서 비교한다. 운영 실측과 합성 응답을 구분하고, 캐시·디바운스·조회 상한을 기록한다.

## 환경 변수

`apps/page0127/.env.local`에 아래 값 필요.

```bash
# 공개 — 클라이언트에서 사용
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_GA_ID=
NEXT_PUBLIC_CLARITY_ID=

# 서버 전용 — NEXT_PUBLIC_ 접두사 금지 (붙는 순간 클라이언트 번들에 노출됨)
YES24_API_KEY=
ANTHROPIC_API_KEY=
SUPABASE_SERVICE_ROLE_KEY=
CRON_SECRET=
```

## 폴더 구조 (FSD)

```
app/                # Next.js App Router (라우트·레이아웃)
src/
├── widgets/        # 페이지를 구성하는 큰 단위 UI (대시보드, 공개 서재 등)
├── features/       # 사용자 행동 단위 기능 (검색, 좋아요 등)
├── entities/       # 도메인 모델 (책, 유저 등)
└── shared/         # 공통 UI·유틸·설정
docs/               # 이 앱에서만 참고하는 세부 문서 (예: cron 정리 로직)
```

프로젝트 전체 기획·진행 상황 문서는 루트 [00_docs/](../../00_docs/) 참고.
