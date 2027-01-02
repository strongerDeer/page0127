-- A draw stays immutable. Its optional saved copy shares annotations with it.
alter table public.book_quotes add column source_draw_date date,
  add column note_memo text not null default '' check(char_length(note_memo)<=1000),
  add column underline_days date[] not null default '{}';
create unique index book_quotes_saved_draw on public.book_quotes(user_id,source_draw_date)
  where source_draw_date is not null;

create table public.daily_quote_notes(
  user_id uuid not null,
  draw_date date not null,
  note_memo text not null default '' check(char_length(note_memo)<=1000),
  underline_days date[] not null default '{}',
  primary key(user_id,draw_date),
  foreign key(user_id,draw_date) references public.sentence_draws(user_id,draw_date) on delete cascade
);
alter table public.daily_quote_notes enable row level security;
create policy own_daily_quote_notes on public.daily_quote_notes for all to authenticated
  using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
revoke all on public.daily_quote_notes from anon, public;
grant select,insert,update,delete on public.daily_quote_notes to authenticated;

-- Take the timestamp from the database. Only today's mark can be undone.
create function public.write_quote_note(p_quote uuid, p_draw date, p_memo text, p_mark boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if me is null or num_nonnulls(p_quote,p_draw)<>1 or num_nonnulls(p_memo,p_mark)<>1 then return false; end if;
  if p_draw is not null then
    insert into public.daily_quote_notes(user_id,draw_date)
      select me,draw_date from public.sentence_draws
      where user_id=me and draw_date=p_draw and sentence_id is not null
      on conflict do nothing;
    update public.daily_quote_notes set note_memo=coalesce(p_memo,note_memo),
      underline_days=case when p_mark is null then underline_days
        when not p_mark then array_remove(underline_days,today)
        when today=any(underline_days) then underline_days else array_append(underline_days,today) end
      where user_id=me and draw_date=p_draw;
  else
    update public.book_quotes set note_memo=coalesce(p_memo,note_memo),
      underline_days=case when p_mark is null then underline_days
        when not p_mark then array_remove(underline_days,today)
        when today=any(underline_days) then underline_days else array_append(underline_days,today) end
      where user_id=me and id=p_quote and source_draw_date is null;
  end if;
  return found;
end $$;

create function public.collect_daily_quote(p_draw date)
returns uuid language plpgsql security invoker set search_path='' as $$
declare me uuid := auth.uid(); result uuid; item record;
begin
  select s.id,s.isbn,s.book_title,s.text,s.page into item
  from public.sentence_draws d join public.daily_sentences s on d.sentence_id=s.id
  where d.user_id=me and d.draw_date=p_draw;
  if not found then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text||item.book_title||item.text,0));
  select q.id into result from public.book_quotes q
  where q.user_id=me and (q.source_draw_date=p_draw or
    (q.text=item.text and (q.isbn=coalesce(nullif(item.isbn,''),'daily:'||item.book_title)
     or exists(select 1 from public.books b where b.user_id=me and b.isbn=q.isbn and b.title=item.book_title))))
  order by q.created_at limit 1;
  if result is null then
    insert into public.book_quotes(user_id,isbn,text,page,source_draw_date)
    values(me,coalesce(nullif(item.isbn,''),'daily:'||item.book_title),item.text,item.page,p_draw)
    returning id into result;
  end if;
  return result;
end $$;
revoke all on function public.write_quote_note(uuid,date,text,boolean),public.collect_daily_quote(date) from public,anon;
grant execute on function public.write_quote_note(uuid,date,text,boolean),public.collect_daily_quote(date) to authenticated;
