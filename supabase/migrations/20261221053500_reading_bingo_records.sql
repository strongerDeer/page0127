-- Validate saved marks before reading_bingo_first_line computes awards.
-- Never modify books, historical games, or already earned badges here.
create function public.reading_bingo_check_records()
returns trigger language plpgsql set search_path = '' as $$
declare
  board jsonb;
begin
  for board in
    select value from jsonb_each(case when jsonb_typeof(new.game->'boards')='object' then new.game->'boards' else '{}'::jsonb end)
    union all select new.game->'challenge'
  loop
    if jsonb_typeof(board) is distinct from 'array' then continue; end if;
    if jsonb_array_length(board) not in (9,16,25,36,49,64) then continue; end if;
    -- One registered book per marked slot, even for rereads. Manual slots
    -- match by normalized title and never expose the linked book on a poster.
    if exists (
      select 1
      from jsonb_array_elements(board) as cells(tile)
      left join lateral (
        select coalesce(nullif(b.isbn,''),b.id::text) as identity_key
        from public.books b
        where b.user_id=new.user_id and b.status='completed'
          and new.edition=extract(year from now() at time zone 'Asia/Seoul')
          and coalesce(extract(year from b.completed_date), b.completed_year)=new.edition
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
      raise exception 'A bingo mark needs a distinct completion for this year' using errcode='23514';
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function public.reading_bingo_check_records() from public,anon,authenticated;
create trigger reading_bingo_check_records before insert or update of game
  on public.reading_bingo_games for each row execute function public.reading_bingo_check_records();
