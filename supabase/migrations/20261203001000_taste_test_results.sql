-- 독서 성향 테스트 기록 (2026-12-03)
--
-- 결정 (HJ, 2026-12-03): 로그인 사용자는 테스트를 풀 때마다 기록이 남는다("새 표 + 별도 PR").
-- 비로그인 사용자는 지금처럼 저장하지 않는다(결과 주소 ?a= 만).
--
-- 왜 profiles 열이 아니라 새 표인가: "기록"이라 다시 풀어도 덮어쓰지 않고 한 줄씩 쌓는다(append-only).
-- 성향이 어떻게 바뀌었는지 시간순으로 볼 수 있고, profiles 새 열의 grant select 함정도 피한다.
--
-- 왜 type_slug 를 믿어도 되나: 서버 액션이 answers 로 점수를 다시 매겨 넣는다(클라이언트가 준 타입을 쓰지 않음).
-- REST 로 직접 넣는 것도 CHECK 로 모양만은 막는다 — 자기 기록만 어지럽힐 수 있어 그 이상은 막지 않는다.
-- 공개/비공개(HJ 12/3 "공개/비공개 선택할 수 있게"): 기본 비공개. 본인은 is_public 한 칸만 바꿀 수 있다
-- (열 단위 grant update(is_public) — 타입·답은 고치지 못한다). 공개한 줄은 누구나 읽는다.

create table if not exists public.taste_test_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- 16타입 slug (entities/taste-analysis PERSONALITY_SLUGS)
  type_slug text not null check (type_slug ~ '^[a-z-]{2,30}$'),
  -- 12문항 답 — 문항마다 보기 번호 한 자리(features/taste-test answerParam 과 같은 모양)
  answers text not null check (answers ~ '^[0-9]{12}$'),
  -- 들어온 문(library_taste·taste_share·direct …) — GA location 과 같은 값
  entry text not null default 'direct' check (entry ~ '^[a-z_]{1,40}$'),
  -- 공개 여부 — 기본 비공개
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

-- 내 기록 최신순(지난 결과 목록)
create index if not exists idx_taste_test_results_user_created
  on public.taste_test_results (user_id, created_at desc);
-- 서재에 보일 공개 결과만(부분 인덱스)
create index if not exists idx_taste_test_results_public
  on public.taste_test_results (user_id, created_at desc) where is_public;

alter table public.taste_test_results enable row level security;

drop policy if exists "Users read own taste test results" on public.taste_test_results;
create policy "Users read own taste test results"
  on public.taste_test_results for select to authenticated
  using ((select auth.uid()) = user_id);

-- 공개한 결과는 누구나(비로그인 포함) 읽는다 — 담긴 건 타입·답·날짜뿐
drop policy if exists "Anyone reads public taste test results" on public.taste_test_results;
create policy "Anyone reads public taste test results"
  on public.taste_test_results for select to anon, authenticated
  using (is_public);

drop policy if exists "Users add own taste test results" on public.taste_test_results;
create policy "Users add own taste test results"
  on public.taste_test_results for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own taste test results" on public.taste_test_results;
create policy "Users delete own taste test results"
  on public.taste_test_results for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users toggle own taste test results" on public.taste_test_results;
create policy "Users toggle own taste test results"
  on public.taste_test_results for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 기본 권한(20260724000000)이 새 표에 anon·authenticated 전부를 주므로 먼저 걷고 필요한 것만 준다.
-- 안 걷으면 표 단위 UPDATE 가 남아 열 단위 grant update(is_public) 가 아무것도 막지 못한다.
revoke all on public.taste_test_results from anon, authenticated;
grant select on public.taste_test_results to anon;
grant select, insert, delete on public.taste_test_results to authenticated;
-- 바꿀 수 있는 건 공개 여부 한 칸뿐
grant update (is_public) on public.taste_test_results to authenticated;

-- 체험 계정 쓰기 차단(20261126000200 과 같은 규칙 — app/demo-db-triggers.test.ts 가 지킨다)
do $$
declare
  t text;
begin
  foreach t in array array['taste_test_results']
  loop
    execute format('drop trigger if exists zz_block_demo_writes on public.%I', t);
    execute format(
      'create trigger zz_block_demo_writes
         before insert or update or delete on public.%I
         for each statement execute function public.block_demo_writes()',
      t
    );
  end loop;
end;
$$;
