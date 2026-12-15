create table public.mosun_poll_votes (
  voter_hash text primary key check (voter_hash ~ '^[a-f0-9]{64}$'),
  choice text not null check (choice in ('nayounggyu', 'kimjangwoo', 'other')),
  other_answer text,
  created_at timestamptz not null default now(),
  check (
    (choice = 'other' and other_answer is not null and char_length(btrim(other_answer)) between 1 and 200)
    or (choice <> 'other' and other_answer is null)
  )
);

alter table public.mosun_poll_votes enable row level security;
revoke all on public.mosun_poll_votes from anon, authenticated;
grant select, insert on public.mosun_poll_votes to service_role;

-- 공개 API는 투표한 브라우저에만 응답한다. 개별 답변은 집계 함수에서 읽지 않는다.
create function public.read_mosun_poll(p_voter_hash text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'choice', mine.choice,
    'counts', (
      select jsonb_build_object(
        'nayounggyu', count(*) filter (where choice = 'nayounggyu'),
        'kimjangwoo', count(*) filter (where choice = 'kimjangwoo'),
        'other', count(*) filter (where choice = 'other')
      )
      from public.mosun_poll_votes
      having count(*) >= 10
    )
  )
  from public.mosun_poll_votes as mine
  where mine.voter_hash = p_voter_hash;
$$;

revoke all on function public.read_mosun_poll(text) from public, anon, authenticated;
grant execute on function public.read_mosun_poll(text) to service_role;
