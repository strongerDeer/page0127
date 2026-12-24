-- 2026-12-24 HJ: reading bingo is per board, not per year.
-- * reading_bingo_games keeps one row per reader at the fixed slot edition=2027
--   ("the board in progress"). Writes no longer depend on the calendar year.
-- * A marked tile must match a completion on or after that board's start day
--   (game.missions[key].countsFrom, else startedOn), not one in the edition year.
-- * A board that reaches its goal (N lines on N×N) is copied to
--   reading_bingo_history ("완료한 빙고"). Abandoned boards are not kept.

-- 1. Fixed slot. Existing 2027 rows continue as the current board.
alter policy reading_bingo_owner on public.reading_bingo_games
  with check (user_id = (select auth.uid()) and edition = 2027);

-- 2. Completion day: the recorded date, or the registration day when only the
--    year is known and the book was registered in that same year.
create function public.reading_bingo_completion_day(
  completed_date date, completed_year integer, created_at timestamptz
) returns date language sql immutable set search_path = '' as $$
  select coalesce(
    completed_date,
    case when completed_year is not null and created_at is not null
          and completed_year = extract(year from created_at at time zone 'Asia/Seoul')::int
         then (created_at at time zone 'Asia/Seoul')::date end
  );
$$;
revoke all on function public.reading_bingo_completion_day(date, integer, timestamptz) from public, anon;
grant execute on function public.reading_bingo_completion_day(date, integer, timestamptz) to authenticated, service_role;

create or replace function public.reading_bingo_check_records()
returns trigger language plpgsql set search_path = '' as $$
declare
  item record;
  since date;
  started text;
begin
  for item in
    select key, value as board
    from jsonb_each(case when jsonb_typeof(new.game->'boards')='object' then new.game->'boards' else '{}'::jsonb end)
    union all select 'challenge', new.game->'challenge'
  loop
    if jsonb_typeof(item.board) is distinct from 'array' then continue; end if;
    if jsonb_array_length(item.board) not in (9,16,25,36,49,64) then continue; end if;
    -- countsFrom: a later stage keeps the first board's day (carried marks).
    started := coalesce(new.game->'missions'->item.key->>'countsFrom',
                        new.game->'missions'->item.key->>'startedOn');
    since := case when started ~ '^\d{4}-\d{2}-\d{2}$' then started::date end;
    -- One registered book per marked slot, even for rereads. Manual slots
    -- match by normalized title and never expose the linked book on a poster.
    if exists (
      select 1
      from jsonb_array_elements(item.board) as cells(tile)
      left join lateral (
        select coalesce(nullif(b.isbn,''),b.id::text) as identity_key
        from public.books b
        where b.user_id=new.user_id and b.status='completed'
          and public.reading_bingo_completion_day(b.completed_date, b.completed_year, b.created_at)
              >= coalesce(since, '-infinity'::date)
          and case when nullif(tile->>'id','') is null then
            lower(regexp_replace(normalize(b.title,NFKC),'[[:space:]]','','g')) =
            lower(regexp_replace(normalize(tile->>'title',NFKC),'[[:space:]]','','g'))
          else b.id::text=tile->>'id' or nullif(b.isbn,'')=tile->>'isbn' end
        order by (b.id::text=tile->>'id') desc, b.id
        limit 1
      ) matched on true
      where tile->'read'='true'::jsonb
      group by matched.identity_key
      having matched.identity_key is null or count(*)>1
    ) then
      raise exception 'A bingo mark needs a distinct completion since the board started' using errcode='23514';
    end if;
  end loop;
  return new;
end;
$$;

-- 3. Completed boards.
create table public.reading_bingo_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  board_key text not null check (board_key in ('challenge','3','4','5','6','7','8')),
  size smallint not null check (size between 3 and 8),
  started_on date not null,
  finished_on date not null,
  board jsonb not null check (jsonb_typeof(board) = 'array' and octet_length(board::text) <= 262144),
  unique (user_id, board_key, size, started_on)
);
create index reading_bingo_history_user_finished
  on public.reading_bingo_history (user_id, finished_on desc);
alter table public.reading_bingo_history enable row level security;
revoke all on public.reading_bingo_history from public, anon, authenticated;
grant select on public.reading_bingo_history to authenticated;
create policy reading_bingo_history_owner on public.reading_bingo_history
  for select to authenticated using (user_id = (select auth.uid()));
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['reading_bingo_history']
  LOOP
    EXECUTE format(
      'CREATE TRIGGER zz_block_demo_writes
         BEFORE INSERT OR UPDATE OR DELETE ON public.%I
         FOR EACH STATEMENT EXECUTE FUNCTION public.block_demo_writes()',
      table_name
    );
  END LOOP;
END;
$$;

-- Runs after the record check and badge stamp. Only the trigger writes history.
create function public.reading_bingo_archive()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  item record;
  n integer;
  started text;
  finished text;
begin
  for item in
    select key, value as board
    from jsonb_each(case when jsonb_typeof(new.game->'boards')='object' then new.game->'boards' else '{}'::jsonb end)
    union all select 'challenge', new.game->'challenge'
  loop
    if jsonb_typeof(item.board) is distinct from 'array' then continue; end if;
    if jsonb_array_length(item.board) not in (9,16,25,36,49,64) then continue; end if;
    n := sqrt(jsonb_array_length(item.board))::int;
    if public.reading_bingo_line_count(item.board) < n then continue; end if;
    started := new.game->'missions'->item.key->>'startedOn';
    if started is null or started !~ '^\d{4}-\d{2}-\d{2}$' then continue; end if;
    finished := new.game->'missions'->item.key->>'finishedOn';
    insert into public.reading_bingo_history(user_id, board_key, size, started_on, finished_on, board)
    values (
      new.user_id, item.key, n, started::date,
      greatest(started::date, case when finished ~ '^\d{4}-\d{2}-\d{2}$' then finished::date
                                   else (now() at time zone 'Asia/Seoul')::date end),
      item.board
    )
    -- Keep the first finish day. A free board may keep filling after its goal.
    on conflict (user_id, board_key, size, started_on) do update set board = excluded.board;
  end loop;
  return null;
end;
$$;
revoke all on function public.reading_bingo_archive() from public, anon, authenticated;
create trigger reading_bingo_archive after insert or update of game on public.reading_bingo_games
  for each row execute function public.reading_bingo_archive();

comment on table public.reading_bingo_history is
  '목표를 달성한 독서 빙고판 기록(완료한 빙고). 트리거만 쓰고 본인만 읽는다.';

NOTIFY pgrst, 'reload schema';
