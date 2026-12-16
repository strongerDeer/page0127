begin;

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

insert into public.official_recommendation_state default values;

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
      and b.status = 'want_to_read'
      and b.official_wishlist_recommendation
      and b.is_public
    group by b.isbn
  ), eligible as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', g.id,
      'title', g.title,
      'save_key', w.save_key,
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
