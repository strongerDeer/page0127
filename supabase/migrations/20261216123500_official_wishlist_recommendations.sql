begin;

alter table public.books
  add column official_wishlist_recommendation boolean not null default false;

-- 기존 위시리스트는 소급 공개하지 않는다. 새로 담는 공식 계정의 위시리스트만 표시한다.
create function public.mark_official_wishlist_recommendation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.official_wishlist_recommendation := old.official_wishlist_recommendation
      and new.user_id is not distinct from old.user_id
      and new.isbn is not distinct from old.isbn;
  else
    new.official_wishlist_recommendation := new.status is not distinct from 'want_to_read'
      and exists (
        select 1 from public.profiles
        where id = new.user_id and username = 'page0127'
      );
  end if;
  return new;
end;
$$;

revoke all on function public.mark_official_wishlist_recommendation()
  from public, anon, authenticated;

create trigger mark_official_wishlist_recommendation
  before insert or update of official_wishlist_recommendation, user_id, isbn
  on public.books
  for each row
  execute function public.mark_official_wishlist_recommendation();

create index books_official_wishlist_recommendation_idx
  on public.books (user_id, isbn)
  where official_wishlist_recommendation and is_public and status = 'want_to_read';

-- 방문자에게는 승인된 공용 카탈로그의 서지 정보만 반환한다.
create function public.get_official_wishlist_recommendations()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with wishlist as (
    select b.isbn, min(b.created_at) as saved_at
    from public.books b
    join public.profiles p on p.id = b.user_id
    where p.username = 'page0127'
      and b.status = 'want_to_read'
      and b.official_wishlist_recommendation
      and b.is_public
    group by b.isbn
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'title', g.title,
    'author', g.author,
    'category', g.category,
    'cover_image', g.cover_image,
    'spine_image', g.spine_image,
    'provider_item_id', g.provider_item_id,
    'source', g.source,
    'width_mm', g.width_mm,
    'height_mm', g.height_mm,
    'thickness_mm', g.thickness_mm
  ) order by w.saved_at, g.id), '[]'::jsonb)
  from wishlist w
  join public.global_books g on g.isbn = w.isbn
  where g.review_status = 'approved' and g.source is distinct from 'manual';
$$;

revoke all on function public.get_official_wishlist_recommendations() from public;
grant execute on function public.get_official_wishlist_recommendations() to anon, authenticated;

commit;
