begin;

-- These six curated editions previously led to the bookstore because their
-- exact ISBNs were missing from the public catalog. This adds only verified
-- bookseller bibliography and images, without creating any reading records.
do $$
declare
  previous_role text := current_setting('request.jwt.claim.role', true);
begin
  perform set_config('request.jwt.claim.role', 'service_role', true);

  insert into public.global_books (
    isbn, provider_item_id, title, sub_title, author, publisher, pub_date,
    category, cover_image, spine_image, page_count, width_mm, height_mm,
    thickness_mm, source, review_status
  )
  select edition.*, 'yes24', 'approved'
  from (values
    ('9791188862290', '76106687', '지구에서 한아뿐', null,
     '정세랑 저', '난다', '2019-07-31', '국내도서-소설/시/희곡',
     'https://image.yes24.com/goods/76106687/XL', 'https://image.yes24.com/goods/76106687/SIDE/XL', 228, 130, 195, 15),
    ('9791156754312', '122280138', '인생', null,
     '위화 저/백원담 역', '푸른숲', '2023-09-12', '국내도서-소설/시/희곡',
     'https://image.yes24.com/goods/122280138/XL', 'https://image.yes24.com/goods/122280138/SIDE/XL', 312, 140, 210, 30),
    ('9788954681179', '102687133', '밝은 밤', null,
     '최은영 저', '문학동네', '2021-07-27', '국내도서-소설/시/희곡',
     'https://image.yes24.com/goods/102687133/XL', 'https://image.yes24.com/goods/102687133/SIDE/XL', 344, 145, 210, 21),
    ('9788932317960', '29172898', '마음', null,
     '나쓰메 소세키 저/송태욱 역', '현암사', '2016-06-25', '국내도서-소설/시/희곡',
     'https://image.yes24.com/goods/29172898/XL', 'https://image.yes24.com/goods/29172898/SIDE/XL', 296, 140, 190, 20),
    ('9791141615055', '172735124', '쥬디 할머니', '소설가가 사랑하는 박완서 단편 베스트 10',
     '박완서 저', '문학동네', '2026-01-20', '국내도서-소설/시/희곡',
     'https://image.yes24.com/goods/172735124/XL', 'https://image.yes24.com/goods/172735124/SIDE/XL', 364, 133, 200, 21),
    ('9788901300283', '194300887', '독성 인간', '그들의 다크 심리를 무력화하는 7가지 심리 전략',
     '리앤 텐 브링크 저/김효정 역', '웅진지식하우스', '2026-07-24', '국내도서-인문',
     'https://image.yes24.com/goods/194300887/XL', 'https://image.yes24.com/goods/194300887/SIDE/XL', 364, 145, 215, 21)
  ) as edition (
    isbn, provider_item_id, title, sub_title, author, publisher, pub_date,
    category, cover_image, spine_image, page_count, width_mm, height_mm,
    thickness_mm
  )
  on conflict (isbn) do nothing;

  perform set_config('request.jwt.claim.role', coalesce(previous_role, ''), true);
end;
$$;

-- The installed recommendations are a frozen baseline. Only the shelf editor writes
-- changes, and the monotonically increasing revision protects edits across tabs.
create table public.official_recommendation_state (
  singleton boolean primary key default true check (singleton),
  revision integer not null default 0 check (revision >= 0),
  edits jsonb not null default '{}'::jsonb check (jsonb_typeof(edits) = 'object')
);

alter table public.official_recommendation_state enable row level security;
revoke all on public.official_recommendation_state from public, anon, authenticated;
grant select, update on public.official_recommendation_state to service_role;

do $$
declare
  table_name text;
begin
  foreach table_name in array array['official_recommendation_state']
  loop
    execute format(
      'create trigger zz_block_demo_writes
         before insert or update or delete on public.%I
         for each statement execute function public.block_demo_writes()',
      table_name
    );
  end loop;
end;
$$;

insert into public.official_recommendation_state default values;

-- Once a public book is recommended through the official wishlist, marking it
-- as reading or completed must not remove it from the recommendation shelf.
drop index public.books_official_wishlist_recommendation_idx;
create index books_official_wishlist_recommendation_idx
  on public.books (user_id, isbn)
  where official_wishlist_recommendation and is_public;

-- No reading record ID is returned. The opaque save key lets a book that was
-- removed from recommendations reappear when the official account saves it again.
create function public.get_official_recommendation_snapshot()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with wishlist as (
    select b.isbn, min(b.created_at) as saved_at,
      pg_catalog.md5(min(b.id::text)) as save_key
    from public.books b
    join public.profiles p on p.id = b.user_id
    where p.username = 'page0127'
      and b.official_wishlist_recommendation
      and b.is_public
    group by b.isbn
  ), eligible as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', g.id,
      'isbn', g.isbn,
      'title', g.title,
      'save_key', w.save_key,
      'added_at', w.saved_at,
      'author', g.author,
      'category', g.category,
      'cover_image', g.cover_image,
      'spine_image', g.spine_image,
      'provider_item_id', g.provider_item_id,
      'source', g.source,
      'width_mm', g.width_mm,
      'height_mm', g.height_mm,
      'thickness_mm', g.thickness_mm
    ) order by w.saved_at, g.id), '[]'::jsonb) as books
    from wishlist w
    join public.global_books g on g.isbn = w.isbn
    where g.review_status = 'approved' and g.source is distinct from 'manual'
  )
  select jsonb_build_object(
    'revision', state.revision,
    'edits', state.edits,
    'wishlist', eligible.books
  )
  from public.official_recommendation_state state
  cross join eligible
  where state.singleton;
$$;

revoke all on function public.get_official_recommendation_snapshot() from public, anon, authenticated;
grant execute on function public.get_official_recommendation_snapshot() to service_role;

commit;
