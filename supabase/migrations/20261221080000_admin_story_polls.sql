-- 글 저장과 투표 설정을 한 번에 반영한다. 기존 투표와 쿠키 키는 바꾸지 않는다.
alter table public.stories add column poll jsonb;

-- 기존 두 글은 정해진 선택지만, 새 글은 공개된 설정에 등록된 선택지만 허용한다.
-- 저장과 투표가 겹쳐도 설정을 바꾸는 동안 이전 선택지가 들어오지 않게 한다.
create function public.check_story_poll_vote() returns trigger
language plpgsql set search_path = '' as $$
declare
  config jsonb;
begin
  if new.story_slug in ('christmas-carol', 'honmono') then
    return new;
  end if;
  select poll into config from public.stories
    where slug = new.story_slug and is_published for share;
  if config is null or config->>'closed' is distinct from 'false'
    or not exists (
      select 1 from jsonb_array_elements(config->'choices') option
      where option->>'id' = new.choice
    ) then
    raise exception 'story_poll_unavailable' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.check_story_poll_vote() from public, anon, authenticated;

alter table public.story_poll_votes
  drop constraint story_poll_votes_check,
  add constraint story_poll_votes_check check (
    case story_slug
      when 'christmas-carol' then choice in ('past', 'present', 'future')
      when 'honmono' then choice in (
        'guilty-club', 'smooth', 'honmono', 'gui-house', 'friendly-feelings', 'pregnancy', 'metal'
      )
      else choice ~ '^[a-z0-9-]{1,48}$' and story_slug <> 'mosun'
    end
  );
create trigger check_story_poll_vote before insert or update on public.story_poll_votes
for each row execute function public.check_story_poll_vote();

-- 한 표라도 있으면 주소·질문·선택지와 원글을 보호한다. 위치 변경·마감·재개는 허용한다.
create function public.protect_story_poll() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.slug = new.slug
    and (old.poll - 'closed' - 'placement') is not distinct from (new.poll - 'closed' - 'placement') then
    return new;
  end if;
  if (old.slug = 'mosun' and exists (select 1 from public.mosun_poll_votes))
    or exists (select 1 from public.story_poll_votes where story_slug = old.slug) then
    raise exception 'story_poll_locked' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.protect_story_poll() from public, anon, authenticated;
create trigger protect_story_poll before update of slug, poll or delete on public.stories
for each row execute function public.protect_story_poll();

-- 편집기에는 합계만 전달한다. 투표자 키와 자유 답변은 읽지 않는다.
create function public.story_poll_totals(p_slug text) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(choice, votes), '{}'::jsonb)
  from (
    select choice, count(*) votes from public.story_poll_votes
      where story_slug = p_slug group by choice
    union all
    select choice, count(*) votes from public.mosun_poll_votes
      where p_slug = 'mosun' group by choice
  ) totals;
$$;
revoke all on function public.story_poll_totals(text) from public, anon, authenticated;
grant execute on function public.story_poll_totals(text) to service_role;
notify pgrst, 'reload schema';
