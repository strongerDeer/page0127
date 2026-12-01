# 프로젝트 스킬

이 리포에서 Claude Code가 쓰는 스킬이에요. 외부 스킬은 원본을 그대로 복사했고, 고치지 않았어요. pr-precheck 만 이 리포용으로 직접 썼어요.

| 폴더 | 출처 | 커밋 | 쓰는 때 |
| --- | --- | --- | --- |
| react-best-practices | vercel-labs/agent-skills | 5a37a63 | React·Next.js 코드 작성·리뷰·성능 개선 |
| supabase-postgres-best-practices | supabase/agent-skills | c9be0e9 | 마이그레이션·RLS·인덱스·쿼리 작성, 느린 쿼리 진단 |
| pr-precheck | 직접 작성(2026-12-01) | - | PR 올리기·머지 전 6단계 점검(영향 범위·자동 검사·폰/PC 화면·공통 화면·성능·지난 사고) |

업데이트할 때는 원본 리포의 같은 폴더를 다시 복사하고, 바뀐 내용을 읽어 본 뒤 커밋해요.
