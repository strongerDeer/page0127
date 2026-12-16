-- Award one shelf badge for the first complete row, column or diagonal.
-- Check the saved boards, never a badge flag or a date supplied by the browser.
alter table public.reading_bingo_games add column first_bingo_on date;

create function public.reading_bingo_has_line(snapshot jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  board jsonb;
  n integer;
begin
  for board in
    select value from jsonb_each(case when jsonb_typeof(snapshot->'boards')='object' then snapshot->'boards' else '{}'::jsonb end)
    union all select snapshot->'challenge'
  loop
    if jsonb_typeof(board) is distinct from 'array' then continue; end if;
    if jsonb_array_length(board) not in (9,16,25,36,49,64) then continue; end if;
    n := sqrt(jsonb_array_length(board))::int;
    if exists (
      with marks as (
        select (pos-1)/n as r, (pos-1)%n as c
        from jsonb_array_elements(board) with ordinality as cells(tile,pos)
        where tile->'read'='true'::jsonb and jsonb_typeof(tile->'title')='string'
      )
      select 1 from marks group by r having count(*)=n
      union all select 1 from marks group by c having count(*)=n
      union all select 1 from marks where r=c having count(*)=n
      union all select 1 from marks where r+c=n-1 having count(*)=n
    ) then return true; end if;
  end loop;
  return false;
end;
$$;
revoke all on function public.reading_bingo_has_line(jsonb) from public, anon;
grant execute on function public.reading_bingo_has_line(jsonb) to authenticated, service_role;

-- Existing snapshots have no timestamp for the first line. Use the award date.
update public.reading_bingo_games
set first_bingo_on=(now() at time zone 'Asia/Seoul')::date
where public.reading_bingo_has_line(game) or game->'badges' ? 'line';

create function public.reading_bingo_stamp()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.first_bingo_on := case when tg_op='UPDATE' then old.first_bingo_on else null end;
  if new.first_bingo_on is null and public.reading_bingo_has_line(new.game) then
    new.first_bingo_on := (now() at time zone 'Asia/Seoul')::date;
  end if;
  return new;
end;
$$;
revoke all on function public.reading_bingo_stamp() from public,anon,authenticated;
create trigger reading_bingo_first_line before insert or update on public.reading_bingo_games
for each row execute function public.reading_bingo_stamp();

CREATE OR REPLACE FUNCTION public.get_public_badge_activity(p_user_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH visits AS (
    SELECT v.visit_date, row_number() OVER (ORDER BY v.visit_date) AS n
    FROM public.user_daily_visits v
    WHERE v.user_id = p_user_id
      AND v.visit_date <= (now() AT TIME ZONE 'Asia/Seoul')::date
  )
  SELECT jsonb_build_object(
    -- Only the earliest award date leaves the private game table.
    'firstBingoOn', (SELECT min(g.first_bingo_on) FROM public.reading_bingo_games g WHERE g.user_id = p_user_id),
    'firstTasteAnalysisAt', (SELECT min(t.created_at) FROM public.taste_analyses t WHERE t.user_id = p_user_id),
    'firstCompatibilityAt', (SELECT min(c.created_at) FROM public.compatibility_analyses c WHERE c.user_id_1 = p_user_id OR c.user_id_2 = p_user_id),
    -- 실제 누적 방문일은 본인만, 방문자는 달성한 단계만 받는다.
    'visitCount', CASE WHEN auth.uid() = p_user_id THEN (SELECT count(*) FROM visits) END,
    'visitMilestones', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('target', n, 'at', visit_date) ORDER BY n)
      FROM visits WHERE n IN (7, 30, 100)
    ), '[]'::jsonb)
  )
  WHERE EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = p_user_id);
$$;

REVOKE ALL ON FUNCTION public.get_public_badge_activity(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_badge_activity(uuid) TO anon, authenticated;
COMMENT ON FUNCTION public.get_public_badge_activity(uuid) IS
  '배지용 첫 빙고 달성일, 첫 분석 시각과 방문 달성 단계만 공개. 실제 방문일수는 본인에게만 반환.';

NOTIFY pgrst, 'reload schema';
