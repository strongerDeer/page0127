-- Supabase Advisor "Auth RLS Initialization Plan" 정리 — 자주 읽는 큰 테이블만 (2026-12-07, HJ 추천안 B)
--
-- 정책 안의 auth.uid() 는 행마다 다시 계산된다. (select auth.uid()) 로 감싸면 Postgres 가 쿼리당 한 번만
-- 계산해 재사용한다(initPlan). 값은 같으므로 권한은 바뀌지 않고 속도만 달라진다 — 행이 많을수록 차이가 크다.
--
-- 정책을 손으로 다시 쓰면 조건을 잘못 옮길 위험이 있어, 지금 DB 에 있는 정책 식(pg_policies)을 그대로 읽어
-- auth.uid()/auth.role()/auth.jwt() 호출만 기계적으로 감싼 뒤 ALTER POLICY 로 바꾼다.
-- 대상·역할·명령(SELECT/INSERT…)·이름은 그대로다. 이미 감싼 호출은 건드리지 않는다.
begin;

do $$
declare
  p record;
  hot text[] := array[
    'books','activities','activity_likes','activity_comments','follows','notifications',
    'book_quotes','book_record_likes','book_memos','reading_records','user_daily_visits','profiles'
  ];
  new_qual text;
  new_check text;
begin
  for p in
    select tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public' and tablename = any(hot)
  loop
    new_qual := p.qual;
    new_check := p.with_check;
    -- 이미 감싼 것(deparse 결과 "( SELECT auth.uid() AS uid)")은 잠시 자리표로 치워 두고, 맨 호출만 감싼다
    new_qual := regexp_replace(new_qual, '\( SELECT auth\.(uid|role|jwt)\(\) AS \1\)', '__WRAPPED_\1__', 'g');
    new_qual := regexp_replace(new_qual, 'auth\.(uid|role|jwt)\(\)', '(select auth.\1())', 'g');
    new_qual := regexp_replace(new_qual, '__WRAPPED_(uid|role|jwt)__', '(select auth.\1())', 'g');
    new_check := regexp_replace(new_check, '\( SELECT auth\.(uid|role|jwt)\(\) AS \1\)', '__WRAPPED_\1__', 'g');
    new_check := regexp_replace(new_check, 'auth\.(uid|role|jwt)\(\)', '(select auth.\1())', 'g');
    new_check := regexp_replace(new_check, '__WRAPPED_(uid|role|jwt)__', '(select auth.\1())', 'g');

    if new_qual is distinct from p.qual then
      execute format('alter policy %I on public.%I using (%s)', p.policyname, p.tablename, new_qual);
    end if;
    if new_check is distinct from p.with_check then
      execute format('alter policy %I on public.%I with check (%s)', p.policyname, p.tablename, new_check);
    end if;
  end loop;
end $$;

commit;
