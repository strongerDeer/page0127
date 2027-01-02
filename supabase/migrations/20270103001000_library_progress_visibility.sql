begin;

create table public.library_progress_visibility (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  goal boolean not null default false,
  bingo boolean not null default false
);

alter table public.library_progress_visibility enable row level security;
revoke all on public.library_progress_visibility from public, anon, authenticated;
create trigger zz_block_demo_writes
  before insert or update or delete on public.library_progress_visibility
  for each statement execute function public.block_demo_writes();

-- Raw targets and their history are owner data, even after opting in to a percentage.
revoke select (reading_goal) on public.profiles from public, anon, authenticated;
revoke select on public.reading_goals from anon;
drop policy "Anyone can read reading goals" on public.reading_goals;
create policy "Owners read their goal history" on public.reading_goals
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.get_private_library_goal(p_owner uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when p.library_is_private then p.library_private_goal else p.reading_goal end
  from public.profiles p
  where p.id = p_owner and p.id = (select auth.uid());
$$;

create function public.get_my_library_progress_visibility()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'goal', coalesce(v.goal, false),
    'bingo', coalesce(v.bingo, false)
  )
  from public.profiles p left join public.library_progress_visibility v on v.user_id = p.id
  where p.id = (select auth.uid()) and not p.is_demo;
$$;

create function public.set_my_library_progress_visibility(p_kind text, p_enabled boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := (select auth.uid());
begin
  if p_kind is null or p_kind not in ('goal', 'bingo') or p_enabled is null or
    not exists (select 1 from public.profiles p where p.id = owner_id and not p.is_demo)
  then return false;
  end if;

  insert into public.library_progress_visibility as v (user_id, goal, bingo)
  values (owner_id, p_kind = 'goal' and p_enabled, p_kind = 'bingo' and p_enabled)
  on conflict (user_id) do update
    set goal = case when p_kind = 'goal' then p_enabled else v.goal end,
        bingo = case when p_kind = 'bingo' then p_enabled else v.bingo end;
  return true;
end;
$$;

create function public.get_library_progress(p_owner uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  visibility public.library_progress_visibility%rowtype;
  current_year integer := extract(year from now() at time zone 'Asia/Seoul');
  target int;
  completed int;
  snapshot jsonb;
  active_board jsonb;
  board_key text;
  board_size int;
  result jsonb := '{}'::jsonb;
begin
  if not public.can_view_library(p_owner) then return null; end if;
  select * into visibility from public.library_progress_visibility where user_id = p_owner;
  if not found then return null; end if;

  if visibility.goal then
    select g.target into target from public.reading_goals g
    where g.user_id = p_owner and g.year = current_year;
    if target > 0 then
      select count(distinct coalesce(nullif(b.isbn, ''), b.id::text)) into completed
      from public.books b
      where b.user_id = p_owner and b.is_public is true and b.status = 'completed'
        and coalesce(extract(year from b.completed_date)::integer, b.completed_year) = current_year;
      result := result || jsonb_build_object('goalPercent', least(100, floor(100.0 * completed / target)::int));
    end if;
  end if;

  if visibility.bingo then
    select g.game into snapshot from public.reading_bingo_games g
    where g.user_id = p_owner and g.edition = 2027;
    board_key := case when snapshot->>'mode' = 'challenge' then 'challenge' else snapshot->>'size' end;
    active_board := case when board_key = 'challenge' then snapshot->'challenge' else snapshot->'boards'->board_key end;
    if jsonb_typeof(active_board) = 'array' and
      jsonb_typeof(snapshot->'auto'->'queues'->board_key) = 'array' and
      snapshot->'missions'->board_key->>'startedOn' is not null
    then
      if jsonb_array_length(active_board) in (9, 16, 25, 36, 49, 64) then
        board_size := sqrt(jsonb_array_length(active_board))::int;
        result := result || jsonb_build_object('bingo', jsonb_build_object(
          'size', board_size,
          'lines', public.reading_bingo_line_count(active_board)
        ));
      end if;
    end if;
  end if;

  return nullif(result, '{}'::jsonb);
end;
$$;

revoke execute on function public.get_my_library_progress_visibility(),
  public.set_my_library_progress_visibility(text, boolean), public.get_library_progress(uuid)
  from public, anon, authenticated;
grant execute on function public.get_my_library_progress_visibility(),
  public.set_my_library_progress_visibility(text, boolean) to authenticated;
grant execute on function public.get_library_progress(uuid) to anon, authenticated;

-- Visitors get the new opt-in current summary, never the historic bingo dates
-- folded into their badge response. Keep all existing badges for the owner.
create or replace function public.get_public_badge_activity(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case
    when not public.can_view_library(p_user_id) then null
    when p_user_id = (select auth.uid()) then library_internal.get_public_badge_activity(p_user_id)
    else library_internal.get_public_badge_activity(p_user_id) - 'bingoMilestones' - 'firstBingoOn'
  end;
$$;

commit;
