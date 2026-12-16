-- One immutable set of 16 labels per edition. No profile ID or IP in bingo data.
create table public.bingo_editions (
  version integer primary key check (version > 0),
  title text not null check (char_length(btrim(title)) between 1 and 20 and title !~ '[[:cntrl:]]'),
  labels text[] not null check (array_ndims(labels)=1 and cardinality(labels)=16 and array_position(labels, null) is null),
  created_at timestamptz not null default now()
);

insert into public.bingo_editions (version, title, labels) values (1, '독서인 양심고백 빙고', array[
  E'눈은 세 쪽\n읽었는데 뇌는\n아직 첫 줄',
  E'오늘도 책을\n읽진 않고\n산책시켰다',
  E'밑줄 안 친\n문장이 더\n눈에 띈다',
  E'‘한 장만 더’\n했더니 새가\n울었다',
  E'예쁜 책갈피\n사놓고\n영수증을 끼운다',
  E'어제 본\n등장인물과\n오늘도 초면',
  E'책 사는 취미와\n읽는 취미는\n별개다',
  E'책 살 때만큼은\n미래의 나를\n믿는다',
  E'카페에서\n책은 소품이고\n주연은 폰이다',
  E'좋은 문장은\n사진첩에\n영구 봉인했다',
  E'독서보다 남은\n쪽수 계산에\n진심이었다',
  E'누워서 읽다가\n책으로\n안면 강타.',
  E'스포는 싫고\n결말은 미리\n보고 싶다',
  E'완독의 기준은\n‘결말 해석’\n검색까지다',
  E'기억력이\n나빠서 재독도\n초독이다',
  E'책은 끝났는데\n나만 아직\n거기 산다'
]);

create table public.bingo_responses (
  version integer not null references public.bingo_editions(version),
  visitor text not null check (visitor ~ '^[0-9a-f]{64}$'),
  first_at timestamptz,
  guest boolean not null,
  selection integer not null check (selection between 0 and 65535),
  revision bigint not null,
  converted_at timestamptz,
  primary key(version,visitor)
);
create index bingo_guest_visit on public.bingo_responses(visitor, first_at desc) where guest;

create table public.bingo_downloads (
  event_id uuid primary key,
  version integer not null references public.bingo_editions(version)
);


alter table public.bingo_editions enable row level security;
alter table public.bingo_responses enable row level security;
alter table public.bingo_downloads enable row level security;
revoke all on public.bingo_editions,public.bingo_responses,public.bingo_downloads from public,anon,authenticated;
grant select,insert on public.bingo_editions,public.bingo_downloads to service_role;
grant select,insert,update on public.bingo_responses to service_role;

-- Renaming keeps all responses. A changed question set starts a new edition.
grant update(title) on public.bingo_editions to service_role;
create function public.publish_bingo_edition(p_version int, p_previous_title text, p_title text, p_labels text[])
returns text language plpgsql set search_path = '' as $$
declare
  current_edition public.bingo_editions%rowtype;
begin
  select * into current_edition from public.bingo_editions where version=p_version for update;
  if not found or current_edition.title is distinct from p_previous_title
    or exists(select 1 from public.bingo_editions where version>p_version)
  then return 'conflict'; end if;
  if current_edition.labels is distinct from p_labels then
    insert into public.bingo_editions(version,title,labels) values(p_version+1,p_title,p_labels);
  elsif current_edition.title is distinct from p_title then
    update public.bingo_editions set title=p_title where version=p_version;
  else return 'unchanged';
  end if;
  return 'saved';
end;
$$;
revoke all on function public.publish_bingo_edition(int,text,text,text[]) from public,anon,authenticated;
grant execute on function public.publish_bingo_edition(int,text,text,text[]) to service_role;

-- First-touch attribution is fixed per browser and edition, including later downloads.
alter table public.bingo_responses add column source text not null default 'other'
  check(source in ('banner','toc','threads','other'));
alter table public.bingo_downloads add column source text not null default 'other'
  check(source in ('banner','toc','threads','other'));
create index bingo_download_source on public.bingo_downloads(version,source);

-- Per-post links are created by administrators. Only the opaque code reaches readers.
create table public.bingo_thread_posts (
  code text primary key default left(replace(gen_random_uuid()::text,'-',''),12)
    check(code='general' or code ~ '^[a-f0-9]{12}$'),
  label text not null unique check(char_length(btrim(label)) between 1 and 48 and label !~ '[[:cntrl:]]'),
  created_version integer not null references public.bingo_editions(version),
  created_at timestamptz not null default now()
);
insert into public.bingo_thread_posts(code,label,created_version) values ('general','게시글 미확인',1);
create table public.bingo_thread_visits (
  version integer not null references public.bingo_editions(version),
  code text not null references public.bingo_thread_posts(code),
  visitor text not null check(visitor ~ '^[0-9a-f]{64}$'),
  primary key(version,code,visitor)
);
alter table public.bingo_thread_posts enable row level security;
alter table public.bingo_thread_visits enable row level security;
revoke all on public.bingo_thread_posts,public.bingo_thread_visits from public,anon,authenticated;
grant select,insert on public.bingo_thread_posts,public.bingo_thread_visits to service_role;
alter table public.bingo_responses add column thread_code text references public.bingo_thread_posts(code);
alter table public.bingo_downloads add column thread_code text references public.bingo_thread_posts(code);

-- Preserve the untagged Threads bucket when upgrading a local preview.
update public.bingo_responses set thread_code='general' where source='threads';
update public.bingo_downloads set thread_code='general' where source='threads';
insert into public.bingo_thread_visits(version,code,visitor)
  select version,'general',visitor from public.bingo_responses where source='threads';

create function public.create_bingo_thread_post(p_label text)
returns text language sql set search_path = '' as $$
  insert into public.bingo_thread_posts(label,created_version)
  values (p_label,(select max(version) from public.bingo_editions))
  returning code;
$$;
revoke all on function public.create_bingo_thread_post(text) from public,anon,authenticated;
grant execute on function public.create_bingo_thread_post(text) to service_role;

-- Clicks can arrive out of order. Keep the latest mask, but count the first non-empty one.
create function public.record_bingo_event(p_version int, p_visitor text, p_guest boolean,
  p_selection int, p_revision bigint, p_download uuid, p_source text, p_post text default null)
returns void language plpgsql set search_path = '' as $$
declare
  first_source text;
  first_post text;
  link_code text;
begin
  if p_source='threads' then
    select code into link_code from public.bingo_thread_posts
      where code=p_post and created_version<=p_version;
    link_code:=coalesce(link_code,'general');
    -- Count distinct browsers per link, even if the first touch was another link.
    insert into public.bingo_thread_visits(version,code,visitor)
    values(p_version,link_code,p_visitor) on conflict do nothing;
  end if;
  -- NULL is a page view. Zero is a deliberate reset. Even a delayed view cannot clear answers.
  if p_selection is null then
    insert into public.bingo_responses(version,visitor,guest,selection,revision,source,thread_code)
    values(p_version,p_visitor,p_guest,0,0,p_source,link_code) on conflict do nothing;
    return;
  end if;
  insert into public.bingo_responses as r(version,visitor,guest,selection,revision,first_at,source,thread_code)
  values(p_version,p_visitor,p_guest,p_selection,p_revision,case when p_selection<>0 then now() end,p_source,link_code)
  on conflict(version,visitor) do update set
    first_at=coalesce(r.first_at,excluded.first_at),
    guest=case when r.first_at is null then excluded.guest else r.guest end,
    selection=case when excluded.revision>r.revision then excluded.selection else r.selection end,
    revision=greatest(r.revision,excluded.revision)
  returning r.source,r.thread_code into first_source,first_post;
  if p_download is not null then
    insert into public.bingo_downloads(event_id,version,source,thread_code) values(p_download,p_version,first_source,first_post)
    on conflict do nothing;
  end if;
end;
$$;

-- Called only after the profile's first successful onboarding. Attribute once to the latest eligible edition.
create function public.convert_bingo_guest(p_visitor text)
returns void language sql set search_path = '' as $$
  update public.bingo_responses set converted_at=now()
  where visitor=p_visitor and converted_at is null and version=(
    select version from public.bingo_responses
    where visitor=p_visitor and guest and first_at between now()-interval '7 days' and now()
    order by first_at desc,version desc limit 1
  );
$$;

-- Aggregate in Postgres so the Supabase response row limit cannot truncate totals.
create function public.bingo_metrics(p_version int)
returns jsonb language sql stable set search_path = '' as $$
  with channels(source) as (values ('banner'),('toc'),('threads'),('other')),
  responses as materialized (
    select source,thread_code,guest,selection,converted_at,first_at
    from public.bingo_responses where version=p_version
  ), posts as (
    select jsonb_agg(jsonb_build_object(
      'code',p.code,'label',p.label,'createdAt',p.created_at,
      'reach',coalesce(v.reach,0),'visitors',coalesce(r.visitors,0),
      'participants',coalesce(r.participants,0),'guests',coalesce(r.guests,0),
      'signups',coalesce(r.signups,0),'downloads',coalesce(d.downloads,0)
    ) order by (p.code='general'),p.created_at desc,p.code) as rows
    from public.bingo_thread_posts p
    left join (
      select code,count(*) as reach from public.bingo_thread_visits
      where version=p_version group by code
    ) v using(code)
    left join (
      select thread_code as code,count(*) as visitors,count(first_at) as participants,
        count(first_at) filter(where guest) as guests,count(converted_at) as signups
      from responses where source='threads' group by thread_code
    ) r using(code)
    left join (
      select thread_code as code,count(*) as downloads from public.bingo_downloads
      where version=p_version and source='threads' group by thread_code
    ) d using(code)
    where p.created_version<=p_version
  ), totals as (
    select source,count(*) as visitors,count(first_at) as participants,
      count(first_at) filter(where guest) as guests,count(converted_at) as signups
    from responses group by grouping sets ((source),())
  ), saves as (
    select source,count(*) as downloads from public.bingo_downloads
    where version=p_version group by grouping sets ((source),())
  ), choices as (
    select source,i,count(*) as n from responses
      cross join generate_series(0,15) as i
    where first_at is not null and selection & (1 << i) <> 0
    group by grouping sets ((source,i),(i))
  ), breakdown as (
    select c.source,jsonb_build_object(
      'visitors',coalesce(t.visitors,0),'participants',coalesce(t.participants,0),
      'guests',coalesce(t.guests,0),'signups',coalesce(t.signups,0),
      'downloads',coalesce(s.downloads,0),
      'counts',array(select coalesce(n,0) from generate_series(0,15) as slot
        left join choices q on q.i=slot and q.source is not distinct from c.source order by slot)
    ) as metrics
    from (select source from channels union all select null) c
    left join totals t on t.source is not distinct from c.source
    left join saves s on s.source is not distinct from c.source
  )
  select metrics || jsonb_build_object('posts',(select rows from posts),'sources',
    (select jsonb_object_agg(source,metrics) from breakdown where source is not null))
  from breakdown where source is null;
$$;
revoke all on function public.record_bingo_event(int,text,boolean,int,bigint,uuid,text,text),
 public.convert_bingo_guest(text),public.bingo_metrics(int) from public,anon,authenticated;
grant execute on function public.record_bingo_event(int,text,boolean,int,bigint,uuid,text,text),
 public.convert_bingo_guest(text),public.bingo_metrics(int) to service_role;
