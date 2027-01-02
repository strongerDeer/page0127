-- Completed boards may keep a queue for the next stage. Count only queued
-- boards below their line goal; a client-provided finish date is not proof.
create function public.reading_bingo_single_active(game jsonb)
returns boolean language sql immutable set search_path = '' as $$
  with boards as (
    select key, case when key = 'challenge' then game->'challenge'
                     else game->'boards'->key end as board
    from jsonb_object_keys(
      case when jsonb_typeof(game #> '{auto,queues}') = 'object'
        then game #> '{auto,queues}' else '{}'::jsonb end
    ) as keys(key)
  )
  select count(*) <= 1 from boards
  where case when jsonb_typeof(board) = 'array'
    then public.reading_bingo_line_count(board) < sqrt(jsonb_array_length(board))
    else false end;
$$;

revoke all on function public.reading_bingo_single_active(jsonb) from public, anon;
grant execute on function public.reading_bingo_single_active(jsonb) to authenticated, service_role;

-- No bulk rewrite. Older snapshots are reconciled on their next save.
alter table public.reading_bingo_games
  add constraint reading_bingo_at_most_one_active
  check (public.reading_bingo_single_active(game)) not valid;
