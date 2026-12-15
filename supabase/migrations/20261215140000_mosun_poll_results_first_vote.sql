-- 투표한 브라우저는 첫 표부터 선택 비율을 볼 수 있다.
create or replace function public.read_mosun_poll(p_voter_hash text)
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
    )
  )
  from public.mosun_poll_votes as mine
  where mine.voter_hash = p_voter_hash;
$$;

notify pgrst, 'reload schema';
