-- 북마크 해제는 책 삭제와 달리 메모나 공개 서재의 대화까지 지우면 안 된다.
create or replace function public.remove_book_wishlist(p_isbn text)
returns uuid[]
language plpgsql
-- 발신자가 수신자의 책 메시지를 직접 조회할 수 없어서 함수 안에서 연결 여부만 검사한다.
-- 조회·잠금·삭제 대상은 모두 로그인한 사용자 소유의 북마크로 한정한다.
security definer
set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  wish_ids uuid[];
  removed_ids uuid[];
begin
  if viewer is null then
    raise exception '로그인이 필요해요.' using errcode = '42501';
  end if;

  -- 확인과 삭제 사이의 책 수정 및 연결 행 추가를 막는다.
  -- 댓글·좋아요·메모의 외래 키 검사는 이 잠금과 충돌한다.
  select coalesce(array_agg(candidate.id), '{}'::uuid[]) into wish_ids
  from (
    select b.id from public.books b
    where b.user_id = viewer and b.isbn = p_isbn and b.status = 'want_to_read'
    order by b.id
    for update
  ) candidate;

  if cardinality(wish_ids) = 0 then
    return wish_ids;
  end if;

  -- 같은 책을 여러 번 담았어도 보호할 기록이 하나라도 있으면 모두 남긴다.
  if exists (
    select 1 from public.books b where b.id = any(wish_ids) and (
      b.start_date is not null or b.completed_date is not null or b.completed_year is not null
      or b.rating is not null or b.is_life_book or cardinality(b.tags) > 0
      or nullif(btrim(b.one_line_review), '') is not null
      or nullif(btrim(b.personal_memo), '') is not null
    )
  ) or exists (
    select 1 from public.book_memos m where m.book_id = any(wish_ids)
      and nullif(btrim(m.memo), '') is not null
  ) or exists (
    select 1 from public.book_comments c where c.book_id = any(wish_ids)
  ) or exists (
    select 1 from public.book_record_likes l where l.book_id = any(wish_ids)
  ) or exists (
    select 1 from public.activities a where a.book_id = any(wish_ids)
      and a.activity_type <> 'book_added'
  ) or exists (
    select 1 from public.reading_envelopes e
    where e.actor_id = viewer and e.source_book_id = any(wish_ids)
  ) then
    return null;
  end if;

  with removed as (
    delete from public.books b
    where b.id = any(wish_ids) and b.user_id = viewer and b.status = 'want_to_read'
    returning b.id
  ) select array_agg(id order by id) into removed_ids from removed;

  if cardinality(removed_ids) is distinct from cardinality(wish_ids) then
    raise exception '서재 기록이 바뀌었어요.' using errcode = '40001';
  end if;

  return removed_ids;
end;
$$;

revoke all on function public.remove_book_wishlist(text) from public, anon;
grant execute on function public.remove_book_wishlist(text) to authenticated;
notify pgrst, 'reload schema';
