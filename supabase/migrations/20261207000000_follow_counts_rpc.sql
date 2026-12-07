-- 팔로워/팔로잉 숫자를 함수(RPC)로 내보내기 (2026-12-07)
--
-- 배경: Supabase 보안 경고 auth_users_exposed(CRITICAL).
--   user_follow_stats 뷰가 FROM auth.users 로 만들어져 있고, security_invoker 가 없어
--   만든 사람(postgres) 권한으로 돈다. anon 도 SELECT 할 수 있어서
--   공개 키만 있으면 가입자 전원의 id·총 가입자 수를 볼 수 있었다.
--
-- 왜 security_invoker 만 켜지 않는가:
--   anon 은 auth.users 를 못 읽고, follows 는 본인 행만 보인다(20261123000100).
--   조회자 권한으로 돌면 남의 팔로워 수가 전부 0 이 된다.
--   "숫자는 공개, 누가는 비공개"라는 설계를 지키려면 RLS 를 건너뛰는 자리가 필요하다.
--
-- 그래서: 숫자만 돌려주는 SECURITY DEFINER 함수.
--   - 입력으로 받은 id 에 대해서만 숫자를 센다 → 가입자 목록을 훑을 방법이 없다.
--   - auth.users 를 읽지 않는다. 없는 id 를 넣어도 0, 0 이 나온다(존재 여부도 안 새어 나감).
--   - 체험 계정이 한 팔로우는 팔로워 수에서 뺀다(20261121000200 뷰와 같은 규칙).
--   - search_path = '' 로 고정해 함수 하이재킹(같은 이름 객체 끼워 넣기)을 막는다.
--   - 한 번에 500명까지만 받는다(익명 호출로 큰 배열을 던지는 남용 방지).
--
-- 뷰 user_follow_stats 는 이 마이그레이션에서 지우지 않는다.
--   운영 db push 는 앱 배포보다 먼저 하므로, 여기서 지우면 배포 전까지 옛 앱이 깨진다.
--   새 앱이 운영에 나간 뒤 다음 마이그레이션에서 DROP 한다.

create or replace function public.get_follow_counts(p_user_ids uuid[])
returns table (user_id uuid, followers_count bigint, following_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(cardinality(p_user_ids), 0) > 500 then
    raise exception 'too many user ids (max 500)' using errcode = '22023';
  end if;

  return query
  select
    ids.id,
    (
      select count(*)
      from public.follows f
      where f.following_id = ids.id
        and f.follower_id <> all (array(select public.demo_user_ids()))
    ),
    (
      select count(*)
      from public.follows f
      where f.follower_id = ids.id
    )
  from (select distinct u.id from unnest(p_user_ids) as u(id) where u.id is not null) as ids;
end;
$$;

revoke execute on function public.get_follow_counts(uuid[]) from public;
grant execute on function public.get_follow_counts(uuid[]) to anon, authenticated, service_role;

comment on function public.get_follow_counts(uuid[]) is
  '주어진 사용자들의 팔로워/팔로잉 숫자만 돌려준다. user_follow_stats 뷰(auth.users 노출) 대체.';
