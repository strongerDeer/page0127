create table public.story_poll_votes (
  story_slug text not null,
  voter_hash text not null check (voter_hash ~ '^[a-f0-9]{64}$'),
  choice text not null,
  created_at timestamptz not null default now(),
  primary key (story_slug, voter_hash),
  check (
    (story_slug = 'christmas-carol' and choice in ('past', 'present', 'future'))
    or (story_slug = 'honmono' and choice in (
      'guilty-club', 'smooth', 'honmono', 'gui-house', 'friendly-feelings', 'pregnancy', 'metal'
    ))
  )
);

alter table public.story_poll_votes enable row level security;
revoke all on public.story_poll_votes from public, anon, authenticated;
grant select, insert on public.story_poll_votes to service_role;

create function public.read_story_poll(p_story_slug text, p_voter_hash text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'choice', mine.choice,
    'counts', (
      select jsonb_object_agg(totals.choice, totals.votes)
      from (
        select choice, count(*) as votes
        from public.story_poll_votes
        where story_slug = p_story_slug
        group by choice
      ) as totals
    )
  )
  from public.story_poll_votes as mine
  where mine.story_slug = p_story_slug
    and mine.voter_hash = p_voter_hash;
$$;

revoke all on function public.read_story_poll(text, text) from public, anon, authenticated;
grant execute on function public.read_story_poll(text, text) to service_role;

notify pgrst, 'reload schema';
