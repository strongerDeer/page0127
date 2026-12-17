-- One size badge per board with at least N lines on an N×N board. Never combine
-- partial scores from different boards, even when they have the same size.
create function public.reading_bingo_line_count(board jsonb)
returns integer language plpgsql immutable set search_path = '' as $$
declare
  n integer;
  lines integer;
begin
  if jsonb_typeof(board) is distinct from 'array' then return 0; end if;
  if jsonb_array_length(board) not in (9,16,25,36,49,64) then return 0; end if;
  n := sqrt(jsonb_array_length(board))::int;
  with marks as (
    select (pos-1)/n as r, (pos-1)%n as c
    from jsonb_array_elements(board) with ordinality as cells(tile,pos)
    where tile->'read'='true'::jsonb and jsonb_typeof(tile->'title')='string'
  ), wins as (
    select 1 from marks group by r having count(*)=n
    union all select 1 from marks group by c having count(*)=n
    union all select 1 from marks where r=c having count(*)=n
    union all select 1 from marks where r+c=n-1 having count(*)=n
  )
  select count(*) into lines from wins;
  return lines;
end;
$$;
revoke all on function public.reading_bingo_line_count(jsonb) from public, anon;
grant execute on function public.reading_bingo_line_count(jsonb) to authenticated, service_role;

create or replace function public.reading_bingo_stamp()
returns trigger language plpgsql set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  board jsonb;
  n integer;
  lines integer;
begin
  new.first_bingo_on := case when tg_op='UPDATE' then old.first_bingo_on else null end;
  new.bingo_completed_on := case when tg_op='UPDATE' then old.bingo_completed_on else '{}'::jsonb end;

  for board in
    select value from jsonb_each(case when jsonb_typeof(new.game->'boards')='object' then new.game->'boards' else '{}'::jsonb end)
    union all select new.game->'challenge'
  loop
    lines := public.reading_bingo_line_count(board);
    if lines = 0 then continue; end if;
    new.first_bingo_on := coalesce(new.first_bingo_on, today);
    n := sqrt(jsonb_array_length(board))::int;
    if lines < n then continue; end if;
    if not new.bingo_completed_on ? n::text then
      new.bingo_completed_on := new.bingo_completed_on || jsonb_build_object(n::text,today);
    end if;
  end loop;
  return new;
end;
$$;

-- Only for pre-migration snapshots: a larger challenge was unlocked by
-- passing every smaller stage. Free boards have no such prerequisite.
-- Install this second trigger only within this statement. It runs after
-- reading_bingo_first_line. Both triggers preserve all earlier award dates.
create function pg_temp.reading_bingo_prior_stages()
returns trigger language plpgsql set search_path = '' as $$
declare
  cells integer;
  n integer;
begin
  if jsonb_typeof(old.game->'challenge') is distinct from 'array' then return new; end if;
  cells := jsonb_array_length(old.game->'challenge');
  if cells not in (16,25,36,49,64) then return new; end if;
  for n in 3..(sqrt(cells)::int - 1) loop
    if not new.bingo_completed_on ? n::text then
      new.bingo_completed_on := new.bingo_completed_on ||
        jsonb_build_object(n::text, (now() at time zone 'Asia/Seoul')::date);
    end if;
  end loop;
  return new;
end;
$$;
do $$
begin
  create trigger reading_bingo_prior_stages before update on public.reading_bingo_games
    for each row execute function pg_temp.reading_bingo_prior_stages();
  update public.reading_bingo_games set game = game where first_bingo_on is not null;
  drop trigger reading_bingo_prior_stages on public.reading_bingo_games;
end;
$$;
drop function pg_temp.reading_bingo_prior_stages();

comment on column public.reading_bingo_games.bingo_completed_on is
  '크기별 최초 목표 달성 배지 획득일. 기존 완주 배지 날짜는 유지.';
comment on function public.get_public_badge_activity(uuid) is
  '첫 빙고와 크기별 빙고 목표 달성일, 분석 및 방문 달성 정보. 실제 방문일수는 본인에게만 반환.';
