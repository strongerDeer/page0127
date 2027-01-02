begin;

do $$
begin
  if to_regprocedure('public.get_public_taste_test_badge(uuid)') is null then
    raise exception 'Apply 20270102224500_public_taste_test_badge first';
  end if;
end;
$$;

alter table public.profiles
  add column library_is_private boolean not null default false,
  add column library_private_goal jsonb;

grant select (library_is_private) on public.profiles to anon, authenticated;

-- Snapshot files contain a shelf image. Only the request-time, checked server
-- route may read them after this migration; public URLs cannot be revoked per owner.
update storage.buckets set public = false where id = 'room-snapshots';

create table public.library_follow_requests (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index library_follow_requests_recipient_idx
  on public.library_follow_requests (following_id, created_at desc);

alter table public.library_follow_requests enable row level security;
revoke all on public.library_follow_requests from public, anon, authenticated;
grant select on public.library_follow_requests to authenticated;
create policy "Participants can read their own follow requests"
  on public.library_follow_requests for select to authenticated
  using ((select auth.uid()) in (follower_id, following_id));
create trigger zz_block_demo_writes
  before insert or update or delete on public.library_follow_requests
  for each statement execute function public.block_demo_writes();

-- Derive the viewer from the session. Follow rows represent approved followers only.
create function public.can_view_library(p_owner uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_owner and (
      not p.library_is_private
      or p.id = (select auth.uid())
      or exists (
        select 1 from public.follows f
        where f.following_id = p.id and f.follower_id = (select auth.uid())
      )
    )
  );
$$;

revoke execute on function public.can_view_library(uuid) from public;
grant execute on function public.can_view_library(uuid) to anon, authenticated, service_role;

-- Restrictive policies compose with the existing per-book visibility and catalog rules.
create policy "Read books within library visibility"
  on public.books as restrictive for select to anon, authenticated
  using (public.can_view_library(user_id));
create policy "Read activities within library visibility"
  on public.activities as restrictive for select to anon, authenticated
  using (public.can_view_library(user_id));
create policy "Read goals within library visibility"
  on public.reading_goals as restrictive for select to anon, authenticated
  using (public.can_view_library(user_id));
create policy "Read guestbook within library visibility"
  on public.library_guestbook_entries as restrictive for select to anon, authenticated
  using (public.can_view_library(room_owner_id));
create policy "Read test results within library visibility"
  on public.taste_test_results as restrictive for select to anon, authenticated
  using (public.can_view_library(user_id));

-- Preserve the existing public RPC shapes while taking visibility into account
-- before their security-definer implementations can read underlying records.
create schema library_internal;
revoke all on schema library_internal from public, anon, authenticated;

alter function public.get_public_taste_history(uuid) set schema library_internal;
alter function public.get_public_badge_activity(uuid) set schema library_internal;
alter function public.get_follow_counts(uuid[]) set schema library_internal;
revoke all on all functions in schema library_internal from public, anon, authenticated;

create function public.get_public_taste_history(p_user_id uuid)
returns table (
  id uuid, personality_type text, created_at timestamptz,
  analyzed_books_count integer, liked_topics text[], evidence jsonb, headline text
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.can_view_library(p_user_id) then return; end if;
  return query select * from library_internal.get_public_taste_history(p_user_id);
end;
$$;

create function public.get_public_badge_activity(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select case when public.can_view_library(p_user_id)
    then library_internal.get_public_badge_activity(p_user_id)
  end;
$$;

create function public.get_follow_counts(p_user_ids uuid[])
returns table (user_id uuid, followers_count bigint, following_count bigint)
language sql stable security definer set search_path = ''
as $$
  select stats.user_id,
    case when public.can_view_library(stats.user_id) then stats.followers_count else 0 end,
    case when public.can_view_library(stats.user_id) then stats.following_count else 0 end
  from library_internal.get_follow_counts(p_user_ids) stats;
$$;

revoke execute on function public.get_public_taste_history(uuid), public.get_public_badge_activity(uuid),
  public.get_follow_counts(uuid[]) from public;
grant execute on function public.get_public_taste_history(uuid), public.get_public_badge_activity(uuid),
  public.get_follow_counts(uuid[]) to anon, authenticated, service_role;

-- This migration follows 20270102224500; its table privileges and owner policy
-- remain in force, and the badge still returns only the chosen public type.
create or replace function public.get_public_taste_test_badge(p_user_id uuid)
returns table (type_slug text)
language sql stable security definer set search_path = ''
as $$
  select result.type_slug
  from public.taste_test_results result
  where result.user_id = p_user_id and result.is_public and public.can_view_library(p_user_id)
  order by result.created_at desc, result.id desc
  limit 1
$$;

revoke all on function public.get_public_taste_test_badge(uuid) from public;
grant execute on function public.get_public_taste_test_badge(uuid) to anon, authenticated;

-- The settings RPC owns this write so changing visibility and resolving pending
-- requests share the same lock as following and approval.
create function public.guard_library_visibility_change()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') and
    ((tg_op = 'INSERT' and new.library_is_private)
      or (tg_op = 'UPDATE' and new.library_is_private is distinct from old.library_is_private))
  then
    raise exception 'Use the library visibility setting' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_library_visibility_change() from public, anon, authenticated;
create trigger guard_library_visibility_change
  before insert or update on public.profiles
  for each row execute function public.guard_library_visibility_change();

-- Keep legacy public profile reads working while clearing their goal field on
-- private profiles. The private copy is never granted as a selectable column.
create function public.preserve_library_goal()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.library_private_goal := null;
    return new;
  end if;
  new.library_private_goal := old.library_private_goal;
  if new.library_is_private then
    if new.reading_goal is not null then
      new.library_private_goal := new.reading_goal;
      if new.reading_goal ->> 'year' ~ '^\d{4}$'
        and new.reading_goal ->> 'target' ~ '^\d{1,4}$'
        and (new.reading_goal ->> 'year')::integer between 1900 and 2100
        and (new.reading_goal ->> 'target')::integer between 1 and 1000
      then
        insert into public.reading_goals (user_id, year, target)
          values (new.id, (new.reading_goal ->> 'year')::integer, (new.reading_goal ->> 'target')::integer)
          on conflict (user_id, year) do update set target = excluded.target, updated_at = now();
      end if;
    end if;
    new.reading_goal := null;
  elsif old.library_is_private then
    new.reading_goal := old.library_private_goal;
    new.library_private_goal := null;
  end if;
  return new;
end;
$$;

revoke execute on function public.preserve_library_goal() from public, anon, authenticated;
create trigger preserve_library_goal before insert or update on public.profiles
  for each row execute function public.preserve_library_goal();

create function public.get_private_library_goal(p_owner uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select p.library_private_goal from public.profiles p
  where p.id = p_owner and p.library_is_private and public.can_view_library(p_owner);
$$;

revoke execute on function public.get_private_library_goal(uuid) from public, anon;
grant execute on function public.get_private_library_goal(uuid) to authenticated;

create function public.set_library_private(p_owner uuid, p_private boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if p_owner is null or p_private is null then
    raise exception 'Library settings are unavailable' using errcode = '42501';
  end if;

  update public.profiles
    set library_is_private = p_private
    where id = p_owner and not is_demo and username is distinct from 'page0127';
  if not found then
    raise exception 'Library settings are unavailable' using errcode = '42501';
  end if;

  if not p_private then
    delete from public.library_follow_requests where following_id = p_owner;
  end if;
end;
$$;

-- Keep older clients working for public accounts. A direct follows insert still
-- cannot skip the approval workflow, including during concurrent privacy changes.
create function public.guard_direct_private_follow()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  is_private boolean;
begin
  if current_setting('role', true) in ('anon', 'authenticated') then
    select p.library_is_private into is_private
      from public.profiles p where p.id = new.following_id for share;
    if is_private and not exists (
      select 1 from public.library_follow_requests r
      where r.following_id = new.following_id and r.follower_id = new.follower_id
        and r.following_id = (select auth.uid())
    ) then
      raise exception 'A follow request must be approved' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_direct_private_follow() from public, anon, authenticated;
create trigger guard_direct_private_follow before insert on public.follows
  for each row execute function public.guard_direct_private_follow();

create function public.request_library_follow(p_owner uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  is_private boolean;
begin
  if actor is null or actor = p_owner or
    not exists (select 1 from public.profiles p where p.id = actor and not p.is_demo)
  then
    raise exception 'This follow is unavailable' using errcode = '42501';
  end if;
  select p.library_is_private into is_private
    from public.profiles p where p.id = p_owner and not p.is_demo for update;
  if not found then
    raise exception 'This follow is unavailable' using errcode = '42501';
  end if;
  if exists (select 1 from public.follows where following_id = p_owner and follower_id = actor) then
    return 'following';
  end if;

  if is_private then
    insert into public.library_follow_requests (following_id, follower_id)
      values (p_owner, actor) on conflict do nothing;
    return 'requested';
  end if;

  insert into public.follows (following_id, follower_id)
    values (p_owner, actor) on conflict do nothing;
  return 'followed';
end;
$$;

create function public.resolve_library_follow(p_follower uuid, p_approve boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
begin
  if actor is null or p_approve is null or
    not exists (select 1 from public.profiles p where p.id = actor
                and p.library_is_private and not p.is_demo for update)
  then
    return false;
  end if;

  perform 1 from public.library_follow_requests
    where following_id = actor and follower_id = p_follower for update;
  if not found then return false; end if;
  if p_approve then
    insert into public.follows (follower_id, following_id)
      values (p_follower, actor) on conflict do nothing;
  end if;
  delete from public.library_follow_requests
    where following_id = actor and follower_id = p_follower;
  return true;
end;
$$;

create function public.cancel_library_follow(p_owner uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.library_follow_requests
    where following_id = p_owner and follower_id = (select auth.uid());
  delete from public.follows
    where following_id = p_owner and follower_id = (select auth.uid());
end;
$$;

create policy "Owners can remove their followers"
  on public.follows for delete to authenticated
  using ((select auth.uid()) = following_id);

revoke execute on function public.set_library_private(uuid, boolean) from public, anon, authenticated;
revoke execute on function public.request_library_follow(uuid) from public, anon;
revoke execute on function public.resolve_library_follow(uuid, boolean) from public, anon;
revoke execute on function public.cancel_library_follow(uuid) from public, anon;
grant execute on function public.set_library_private(uuid, boolean) to service_role;
grant execute on function public.request_library_follow(uuid) to authenticated;
grant execute on function public.resolve_library_follow(uuid, boolean) to authenticated;
grant execute on function public.cancel_library_follow(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
