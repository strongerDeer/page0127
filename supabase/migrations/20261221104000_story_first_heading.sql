-- NULL은 기존 글의 기본 표시, 빈 문자열은 자동 제목 숨김, 나머지는 직접 입력한 제목.
-- 기존 글의 본문, 수정 시각, 투표 설정은 갱신하지 않는다.
alter table public.stories add column first_heading text
  check (char_length(first_heading) <= 60
    and first_heading = btrim(first_heading)
    and first_heading !~ '[[:cntrl:]]');

notify pgrst, 'reload schema';
