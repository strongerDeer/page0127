-- A free board can skip sizes. Keep a date only for actual full boards.
alter table public.reading_bingo_games
  add column bingo_completed_on jsonb not null default '{}'::jsonb;

create or replace function public.reading_bingo_stamp()
returns trigger language plpgsql set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  board jsonb;
  size_key text;
begin
  -- Ignore any award data supplied by the client, even on initial insert.
  new.first_bingo_on := case when tg_op='UPDATE' then old.first_bingo_on else null end;
  new.bingo_completed_on := case when tg_op='UPDATE' then old.bingo_completed_on else '{}'::jsonb end;
  if new.first_bingo_on is null then
    if not public.reading_bingo_has_line(new.game) then return new; end if;
    new.first_bingo_on := today;
  end if;

  for board in
    select value from jsonb_each(case when jsonb_typeof(new.game->'boards')='object' then new.game->'boards' else '{}'::jsonb end)
    union all select new.game->'challenge'
  loop
    if jsonb_typeof(board) is distinct from 'array' then continue; end if;
    if jsonb_array_length(board) not in (9,16,25,36,49,64) then continue; end if;
    size_key := sqrt(jsonb_array_length(board))::int::text;
    if new.bingo_completed_on ? size_key then continue; end if;
    if not exists (
      select 1 from jsonb_array_elements(board) cells(tile)
      where tile->'read' is distinct from 'true'::jsonb
         or jsonb_typeof(tile->'title') is distinct from 'string'
    ) then
      new.bingo_completed_on := new.bingo_completed_on || jsonb_build_object(size_key,today);
    end if;
  end loop;
  return new;
end;
$$;

-- Older snapshots have no timestamp for full boards. Award them today.
update public.reading_bingo_games set game = game where first_bingo_on is not null;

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
    -- Only earned sizes and their earliest dates leave the private game table.
    'bingoMilestones', coalesce((
      select jsonb_agg(jsonb_build_object('size', size, 'at', first_on) order by size)
      from (
        select m.key::int as size, min(m.value::date) as first_on
        from public.reading_bingo_games g
        cross join lateral jsonb_each_text(g.bingo_completed_on) m
        where g.user_id = p_user_id
        group by m.key
      ) earned
    ), '[]'::jsonb),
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
  '배지용 첫 빙고와 크기별 완주 달성일, 첫 분석 시각과 방문 달성 단계만 공개. 실제 방문일수는 본인에게만 반환.';

NOTIFY pgrst, 'reload schema';
