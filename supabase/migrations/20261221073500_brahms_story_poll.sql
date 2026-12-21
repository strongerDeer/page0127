-- 기존 표와 (story_slug, voter_hash) 고유 키, 읽기 함수 및 권한은 그대로 둔다.
alter table public.story_poll_votes
  drop constraint story_poll_votes_check,
  add constraint story_poll_votes_check check (
    (story_slug = 'christmas-carol' and choice in ('past', 'present', 'future'))
    or (story_slug = 'honmono' and choice in (
      'guilty-club', 'smooth', 'honmono', 'gui-house', 'friendly-feelings', 'pregnancy', 'metal'
    ))
    or (story_slug = 'brahms' and choice in ('simon', 'roger'))
  );
