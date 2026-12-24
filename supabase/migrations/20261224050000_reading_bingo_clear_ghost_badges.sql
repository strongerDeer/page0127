-- 2026-12-24: one-time cleanup of first-bingo / size badges left behind by
-- manual marks from before #942 (12/21). Those marks were removed from the
-- boards, but reading_bingo_stamp() always keeps earlier award dates, so the
-- shelf still showed "첫 빙고" for readers who never had a line.
-- Rule: a row whose saved boards have no completed line at all loses its
-- award dates. Rows that still hold a line, and every game/revision, stay as is.
-- Safe to re-run: rows with real lines are never touched.
alter table public.reading_bingo_games disable trigger reading_bingo_first_line;

update public.reading_bingo_games g
set first_bingo_on = null,
    bingo_completed_on = '{}'::jsonb
where (g.first_bingo_on is not null or g.bingo_completed_on <> '{}'::jsonb)
  and not exists (
    select 1
    from (
      select value as board
      from jsonb_each(case when jsonb_typeof(g.game->'boards')='object' then g.game->'boards' else '{}'::jsonb end)
      union all select g.game->'challenge'
    ) boards
    where public.reading_bingo_line_count(boards.board) > 0
  );

alter table public.reading_bingo_games enable trigger reading_bingo_first_line;

NOTIFY pgrst, 'reload schema';
