-- Attribute completed authentication to the allowlisted page that prompted it.
create table public.auth_entry_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('existing_login', 'signup_completed')),
  source text not null,
  page_path text not null,
  created_at timestamptz not null default now(),
  constraint auth_entry_source_path check (
    (source = 'official_library_sticky' and page_path = '/page0127')
    or (source = 'sentence_join' and page_path = '/sentence')
    or (
      source in ('typing_progress_login', 'typing_rank_login')
      and page_path in ('/typing/little-prince', '/typing/christmas-carol')
    )
  )
);

create index auth_entry_events_date_idx on public.auth_entry_events (created_at, id);
create index auth_entry_events_user_id_idx on public.auth_entry_events (user_id);
create unique index auth_entry_events_signup_once
  on public.auth_entry_events (user_id) where kind = 'signup_completed';

alter table public.auth_entry_events enable row level security;
revoke all on public.auth_entry_events from public, anon, authenticated;
grant select, insert on public.auth_entry_events to service_role;
grant usage on sequence public.auth_entry_events_id_seq to service_role;
