# page0127. 작업 규칙 (AGENTS.md)

Claude Code와 Codex가 **같은 규칙**을 읽도록 이 파일 하나를 원본으로 둔다.
`CLAUDE.md`는 이 파일을 `@AGENTS.md`로 가져온다. 규칙을 고칠 때는 이 파일만 고친다.

## 프로젝트 구조
- 모노레포(npm workspaces + turbo): 앱 `apps/page0127`(Next.js, React, TypeScript, Supabase), 공용 `packages/*`.
- 앱 코드는 `apps/page0127/src` 아래 `entities`·`features`·`shared`·`widgets`로 나뉜다.
- Node `>=22.19.0 <23`.

## 명령
```bash
npm run lint && npm run type-check && npm run test
OPENAI_API_KEY=dummy npm run build -w page0127   # 앱 코드를 바꿨을 때
```
테스트·린트가 실패하면 실패한 것만 다시 돌린다. 테스트를 지우거나 skip해서 초록을 만들지 않는다.

## 일하는 방식
- 바로 고치지 말고, 관련 파일과 현재 동작을 먼저 설명한다. 기대와 다른 점이 있으면 수정안을 2개 이상 장단점과 함께 비교하고, 사용자가 정한 뒤에 고친다.
- 사용자 응답은 항상 한글. 설명은 "왜 이렇게 동작하는가" 중심으로 한다.
- 작은 범위를 고치고 PR 단위로 나눈다. PR을 올리기 전에는 `.claude/skills/pr-precheck/SKILL.md`의 6단계를 따른다.
- PR 본문에 "Generated with Claude Code"·세션 링크를 넣지 않고, 커밋에 Co-Authored-By·Claude-Session 줄을 넣지 않는다.
- 배포는 main 머지까지만 한다. 운영 배포(1→2)는 사람이 수동으로 한다.
- dependabot PR에는 직접 커밋하지 않는다.

## 표기·제품 규칙
- 화면 문구의 서비스 이름은 항상 **"page0127."** (마침표 포함, 조사도 "page0127.은").
- 리포 문서·코드·PR에 경쟁 서비스 이름을 적지 않는다.
- 화면 용어는 고치기·지우기가 아니라 수정·삭제로 쓴다.
- 쨍한 민트 큰 면(`--teal-500` 배경)은 쓰지 않는다.

## DB·마이그레이션
- Supabase dev ref `uglagvujxbgdozsucxgp`, 운영 ref `sjngwxtykqhlsvxcyqah`. `db push` 전에 ref를 확인한다.
- 마이그레이션 PR은 dev → 운영 `db push`를 한 뒤 머지한다. 번호 충돌과 `EXPECTED_MIGRATION_VERSION`도 확인한다.
- `profiles`에 새 열을 추가하면 `grant select (열)`을 넣는다.
- 자세한 기준은 `REVIEW.md`.

## Review guidelines
코드 리뷰(Codex·Claude 공통)는 루트의 `REVIEW.md` 기준을 따른다. 요약:
- 새 테이블·열·뷰에 RLS가 없거나 `using (true)`면 P0.
- `SUPABASE_SERVICE_ROLE_KEY`가 `NEXT_PUBLIC_`로 노출되거나 클라이언트 코드가 `createAdminClient`를 import하면 P0.
- 뷰·함수가 `auth.users`를 anon·authenticated에게 노출하면 P0.
- 로그인·책 등록·서재 집계·공유·마이그레이션 같은 핵심 흐름을 테스트 없이 바꾸면 P1.
- 마이그레이션이 운영 `db push` 순서·번호 충돌·`grant select`를 지키지 않으면 P1.
- `unstable_cache` 반환 모양을 바꿨는데 캐시 열쇠 버전을 안 올렸으면 P1.
- 서비스 이름이 "page0127."로 표기되지 않았거나 경쟁 서비스 이름이 들어갔으면 P1.
- 취향 차이(이름, 줄 바꿈)는 지적하지 않는다.
