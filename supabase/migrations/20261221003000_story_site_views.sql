-- 공개 글의 사이트 조회. 첫 유효 조회부터 집계하고 이전 기간은 추정하지 않는다.
create table public.story_view_start (
  singleton boolean primary key default true check (singleton),
  started_at timestamptz not null default now()
);
create table public.story_daily_views (
  view_date date not null,
  story_id uuid not null references public.stories(id) on delete cascade,
  views bigint not null check (views > 0),
  primary key (view_date, story_id)
);
create index story_daily_views_story on public.story_daily_views (story_id);
-- 글별 무작위 요청 키만 보관. 다른 글과 연결할 사용자 식별자는 없다.
create table public.story_view_receipts (
  event_id uuid primary key,
  received_at timestamptz not null default now()
);
create index story_view_receipts_expiry on public.story_view_receipts (received_at);
alter table public.story_view_start enable row level security;
alter table public.story_daily_views enable row level security;
alter table public.story_view_receipts enable row level security;
revoke all on public.story_view_start, public.story_daily_views, public.story_view_receipts from public, anon, authenticated;
grant select, insert on public.story_view_start to service_role;
grant select, insert, update on public.story_daily_views to service_role;
-- FOR UPDATE SKIP LOCKED에는 잠글 표의 열 하나에 대한 UPDATE 권한이 필요하다.
grant select, insert, delete, update (received_at) on public.story_view_receipts to service_role;

create function public.record_story_view(p_story_id uuid, p_event_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  -- ISR에 남은 비공개 글도 다시 확인한다. 집계가 끝나기 전 공개 상태가 바뀌지 않게 한다.
  perform 1 from public.stories where id = p_story_id and is_published for share;
  if not found then return; end if;
  insert into public.story_view_receipts(event_id) values (p_event_id)
    on conflict do nothing;
  if not found then return; end if;
  insert into public.story_view_start default values on conflict do nothing;
  insert into public.story_daily_views as d(view_date, story_id, views)
    values ((now() at time zone 'Asia/Seoul')::date, p_story_id, 1)
    on conflict (view_date, story_id) do update set views = d.views + 1;
  -- 새 조회 때 하루 지난 재시도 키를 소량씩 지운다.
  delete from public.story_view_receipts where event_id in (
    select event_id from public.story_view_receipts
    where received_at < now() - interval '1 day'
    order by received_at limit 64 for update skip locked
  );
end;
$$;

create function public.read_story_views(p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'started', (select (started_at at time zone 'Asia/Seoul')::date from public.story_view_start),
    'counts', coalesce(jsonb_object_agg(story_id, total), '{}'::jsonb)
  ) from (
    select story_id, sum(views) as total from public.story_daily_views
    where view_date between p_from and p_to group by story_id
  ) totals;
$$;

revoke all on function public.record_story_view(uuid,uuid), public.read_story_views(date,date) from public, anon, authenticated;
grant execute on function public.record_story_view(uuid,uuid), public.read_story_views(date,date) to service_role;
notify pgrst, 'reload schema';
