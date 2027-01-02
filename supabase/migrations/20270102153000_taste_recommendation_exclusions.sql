-- Reader preferences outlive a particular analysis. Never alter the library.
create table public.taste_recommendation_exclusions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  isbn text,
  title text not null,
  author text,
  created_at timestamptz not null default now()
);

create unique index taste_exclusions_edition
  on public.taste_recommendation_exclusions(user_id,isbn)
  where isbn is not null;
create unique index taste_exclusions_pending
  on public.taste_recommendation_exclusions(user_id,title,coalesce(author,''))
  where isbn is null;

alter table public.taste_recommendation_exclusions enable row level security;
revoke all on public.taste_recommendation_exclusions from public, anon, authenticated;
grant select,delete on public.taste_recommendation_exclusions to authenticated;
grant insert (isbn,title,author) on public.taste_recommendation_exclusions to authenticated;
grant select on public.taste_recommendation_exclusions to service_role;

create policy read_own_exclusions on public.taste_recommendation_exclusions
  for select to authenticated using (user_id=(select auth.uid()));
create policy restore_own_exclusions on public.taste_recommendation_exclusions
  for delete to authenticated using (user_id=(select auth.uid()));
create policy hide_own_recommendations on public.taste_recommendation_exclusions
  for insert to authenticated with check (
    user_id=(select auth.uid()) and exists (
      select 1 from public.book_recommendations r
      join public.taste_analyses a on a.id=r.taste_analysis_id
      where a.user_id=(select auth.uid())
        and r.isbn is not distinct from taste_recommendation_exclusions.isbn
        and r.title=taste_recommendation_exclusions.title
        and r.author is not distinct from taste_recommendation_exclusions.author
    )
  );

create trigger zz_block_demo_writes
  before insert or update or delete on public.taste_recommendation_exclusions
  for each statement execute function public.block_demo_writes();
