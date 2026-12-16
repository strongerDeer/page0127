-- Keep the existing (user_id, edition) rows. Only December opens a second
-- writable year. Earlier saved editions remain readable by the owner.
alter policy reading_bingo_owner on public.reading_bingo_games
  with check (
    user_id = (select auth.uid())
    and edition between extract(year from now() at time zone 'Asia/Seoul')::int
                    and extract(year from (now() at time zone 'Asia/Seoul') + interval '1 month')::int
  );
