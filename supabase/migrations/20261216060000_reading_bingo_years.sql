-- Keep all 2027 snapshots and the original (user_id, edition) key.
alter table public.reading_bingo_games
  drop constraint reading_bingo_games_edition_check,
  add constraint reading_bingo_games_edition_check check (edition >= 2027);

-- An owner may read all of their saved years, but only write the active edition.
-- The inaugural board opens before January so readers can plan their 2027 list.
alter policy reading_bingo_owner on public.reading_bingo_games
  with check (
    user_id = (select auth.uid())
    and edition = greatest(2027, extract(year from now() at time zone 'Asia/Seoul')::int)
  );
