-- One private game per reader and edition. The client compares revisions before saving.
create table public.reading_bingo_games (
  user_id uuid not null references auth.users(id) on delete cascade,
  edition smallint not null check (edition = 2027),
  revision integer not null check (revision > 0),
  game jsonb not null check (
    jsonb_typeof(game) = 'object' and octet_length(game::text) <= 2097152
  ),
  primary key (user_id, edition)
);

alter table public.reading_bingo_games enable row level security;
revoke all on public.reading_bingo_games from public, anon, authenticated;
grant select, insert, update (revision, game) on public.reading_bingo_games to authenticated;

create policy reading_bingo_owner on public.reading_bingo_games
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Follow the common demo guard convention used by the migration audit.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['reading_bingo_games']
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
