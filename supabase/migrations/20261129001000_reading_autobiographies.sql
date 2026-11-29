-- 독서 자서전 (2026-11-29)
--
-- 완독 기록을 연도별 "장(章)"으로 엮은 글을 저장한다.
-- 방법 A(HJ 결정): 숫자(연도별 권수·분야 비율·5점 비율·재독 별점 변화…)는 앱 코드가 세고(facts),
-- AI 는 그 숫자로 제목·장 제목·본문만 쓴다(content). 둘을 따로 저장해서 화면의 숫자 칩·막대는
-- 언제나 코드가 센 값에서 나오고, AI 가 숫자를 틀리게 적어도 화면 숫자는 흔들리지 않는다.
--
-- 왜 INSERT 정책이 없나: 결과는 서버(service_role)만 쓴다(20261124000700 과 같은 방침).
-- 사용자 키로 쓸 수 있으면 AI 를 거치지 않은 글을 직접 넣을 수 있다.

create table if not exists public.reading_autobiographies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,

  -- 몇 년판인지(KST 기준 만든 해). 한 해에 한 권 — 같은 해 다시 만들기는 어드민만(앱이 막는다)
  edition_year int not null,

  -- 코드가 센 숫자(장부). 모양은 entities/autobiography/model/types.ts 의 AutobiographyFacts
  facts jsonb not null,
  -- AI 가 쓴 글. 모양은 AutobiographyContent
  content jsonb not null,

  books_count int not null,
  analysis_model text not null,
  cost_in_cents int,

  created_at timestamptz not null default now()
);

create index if not exists idx_reading_autobiographies_user_created
  on public.reading_autobiographies (user_id, created_at desc);

alter table public.reading_autobiographies enable row level security;

-- 지금은 본인만 읽는다(공유는 나중에 따로 정한다)
create policy "Users can view their own autobiographies"
  on public.reading_autobiographies for select
  using (auth.uid() = user_id);

-- 본인이 지울 수 있게 한다(다시 만들기 전 정리, 탈퇴 전 정리)
create policy "Users can delete their own autobiographies"
  on public.reading_autobiographies for delete
  using (auth.uid() = user_id);

-- AI 사용 기록에 'autobiography' 종류 추가
alter table public.ai_usage_logs
  drop constraint if exists ai_usage_logs_feature_check;
alter table public.ai_usage_logs
  add constraint ai_usage_logs_feature_check
  check (feature in ('taste_analysis', 'compatibility', 'autobiography'));

-- reserve_ai_usage: 종류 목록과 전역 예산 합계에 자서전을 넣는다.
-- 나머지는 20260808000001 과 같다(같은 관문 하나를 유지한다).
create or replace function reserve_ai_usage(
  p_feature text,
  p_budget_cents integer default null
)
returns table(allowed boolean, remaining integer, usage_id uuid)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid := auth.uid();
  v_used int;
  v_new_id uuid;
  v_spent_cents int;
  v_monthly_limit constant int := 3;
  v_start_of_month timestamptz :=
    date_trunc('month', now() at time zone 'Asia/Seoul')
    at time zone 'Asia/Seoul';
begin
  if v_user is null then
    return query select false, 0, null::uuid;
    return;
  end if;

  if p_feature not in ('taste_analysis', 'compatibility', 'autobiography') then
    raise exception 'Unsupported AI usage feature'
      using errcode = '22023';
  end if;

  if p_budget_cents is not null then
    select coalesce(sum(cost_in_cents), 0) into v_spent_cents
    from (
      select cost_in_cents from taste_analyses where created_at >= v_start_of_month
      union all
      select cost_in_cents from compatibility_analyses where created_at >= v_start_of_month
      union all
      select cost_in_cents from reading_autobiographies where created_at >= v_start_of_month
    ) spend;

    if v_spent_cents >= p_budget_cents then
      return query select false, 0, null::uuid;
      return;
    end if;
  end if;

  perform pg_advisory_xact_lock(
    hashtext(v_user::text || ':' || p_feature)::bigint
  );

  select count(*)
    into v_used
    from ai_usage_logs
   where user_id = v_user
     and feature = p_feature
     and created_at >= v_start_of_month;

  if v_used >= v_monthly_limit then
    return query select false, 0, null::uuid;
    return;
  end if;

  insert into ai_usage_logs (user_id, feature)
  values (v_user, p_feature)
  returning id into v_new_id;

  return query
    select true, v_monthly_limit - (v_used + 1), v_new_id;
end;
$function$;

revoke all on function reserve_ai_usage(text, integer) from public;
grant execute on function reserve_ai_usage(text, integer) to authenticated;
