-- 책 달력 포스터 주소 CHECK(https 만) 풀기 — 로컬 Supabase 는 http://127.0.0.1 이라
-- 맥 미리보기에서 포스터를 저장할 수 없었다(2026-12-05). 주소는 서버 액션이
-- "우리 book-event-posters 버킷 공개 주소인지"로 검사하므로(assertOwnPoster) DB 는 형식만 둔다.
-- (banner-art 의 hero_slides.art_url 도 CHECK 없이 같은 방식)
ALTER TABLE public.book_events
  DROP CONSTRAINT IF EXISTS book_events_poster_url_check;
