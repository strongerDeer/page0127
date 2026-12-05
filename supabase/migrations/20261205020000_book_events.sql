-- 책 달력: 책 기념일·도서전 같은 행사·책 전시를 모아 두는 표 (2026-12-05 HJ)
--
-- 화면 두 곳이 읽는다.
--   A. 오늘의 문장(/sentence) 위 한 줄 — 오늘 무언가 있는 날에만
--   B. 책 달력 페이지 — 한 달 목록
-- 어드민(/admin/book-calendar)에서 HJ가 직접 고른 것만 넣는다. 자동 수집은 하지 않는다.
--
-- 왜 RLS 가 "공개된 줄"만 거르고 날짜는 거르지 않나 (12/5 HJ A안)
--   홈 표지(cover_themes)는 "지금 게시 중"을 RLS 가 now() 로 거른다. 책 달력은 다르다.
--   - "매년 4/23"처럼 해마다 돌아오는 날이 있다(연도를 무시한 월-일 비교)
--   - B 페이지는 오늘만이 아니라 지난 달·다음 달도 보여 준다
--   그래서 DB 는 권한(누가 읽나)만 맡고, 날짜 판단(오늘 무엇을 띄우나)은
--   앱의 순수 함수(src/entities/book-calendar/model/bookCalendar.ts)가 단위 테스트와 함께 맡는다.
--   줄 수가 많아야 수백 개라 공개 목록을 통째로 읽어 캐시한다.

CREATE TABLE IF NOT EXISTS public.book_events (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- event 행사(도서전) / exhibition 전시 / day 기념일
  kind            text NOT NULL CHECK (kind IN ('event', 'exhibition', 'day')),
  title           text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 80),
  -- 한두 줄 소개. 화면에 그대로 나온다
  summary         text NOT NULL DEFAULT '' CHECK (char_length(summary) <= 200),
  place           text CHECK (place IS NULL OR char_length(place) <= 80),
  -- 공식 페이지. https 만 받는다(화면이 a href 로 그대로 쓴다)
  link_url        text CHECK (link_url IS NULL OR link_url ~ '^https://'),
  -- 날짜는 한국 날짜 그대로(시각 없음). 끝일이 없으면 하루짜리
  starts_on       date NOT NULL,
  ends_on         date,
  -- true 면 연도를 무시하고 해마다 같은 월-일에 돌아온다(세계 책의 날, 독서의 달 …)
  repeats_yearly  boolean NOT NULL DEFAULT false,
  -- 예매(모두 선택) — 행사·전시만. 12/5 HJ "얼리버드나 티켓 구매 기간도"
  early_bird_starts_on date,
  early_bird_ends_on   date,
  ticket_starts_on     date,
  ticket_ends_on       date,
  ticket_url      text CHECK (ticket_url IS NULL OR ticket_url ~ '^https://'),
  price_note      text CHECK (price_note IS NULL OR char_length(price_note) <= 80),
  -- 끄면 화면 어디에도 안 나온다(지우지 않고 숨기기)
  is_published    boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT book_events_period_order
    CHECK (ends_on IS NULL OR ends_on >= starts_on),
  -- 해마다 돌아오는 날은 1년보다 짧아야 한 해에 한 번만 겹친다
  CONSTRAINT book_events_yearly_span
    CHECK (NOT repeats_yearly OR ends_on IS NULL OR ends_on < starts_on + interval '1 year'),
  -- 기념일은 예매가 없고, 해마다 돌아오는 날에 특정 연도의 예매 날짜를 붙이지 않는다
  CONSTRAINT book_events_ticket_only_dated_events
    CHECK (
      (kind <> 'day' AND NOT repeats_yearly)
      OR (early_bird_starts_on IS NULL AND early_bird_ends_on IS NULL
          AND ticket_starts_on IS NULL AND ticket_ends_on IS NULL
          AND ticket_url IS NULL AND price_note IS NULL)
    ),
  CONSTRAINT book_events_early_bird_order
    CHECK (early_bird_starts_on IS NULL OR early_bird_ends_on IS NULL
           OR early_bird_ends_on >= early_bird_starts_on),
  CONSTRAINT book_events_ticket_order
    CHECK (ticket_starts_on IS NULL OR ticket_ends_on IS NULL
           OR ticket_ends_on >= ticket_starts_on)
);

COMMENT ON TABLE public.book_events IS
  '책 달력(행사·전시·기념일). 어드민에서 넣고, 공개된 줄을 앱이 통째로 읽어 날짜를 판단한다.';

-- 누구나 공개된 줄만 읽는다. 쓰기 정책은 없다 → 어드민은 service role 로만 쓴다(cover_themes 와 같다).
ALTER TABLE public.book_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anyone can read published book events" ON public.book_events;
CREATE POLICY "anyone can read published book events"
  ON public.book_events FOR SELECT
  USING (is_published = true);

REVOKE ALL ON public.book_events FROM anon, authenticated;
GRANT SELECT ON public.book_events TO anon, authenticated;

-- 처음 넣을 데이터: 출처로 확인한 것만(12/5 기획 스레드 표).
-- 같은 id 를 써서 두 번 돌아도 한 번만 들어간다. 출판의 날·시의 날은 확인 전이라 넣지 않는다.
INSERT INTO public.book_events (id, kind, title, summary, place, link_url, starts_on, ends_on, repeats_yearly)
VALUES
  ('b0c4e000-0000-4000-8000-000000000001', 'event', '2027 서울국제도서전',
   '해마다 열리는 국내 가장 큰 책 축제예요.', '코엑스 A·B홀', 'https://sibf.kr',
   '2027-06-16', '2027-06-20', false),
  ('b0c4e000-0000-4000-8000-000000000002', 'day', '도서관의 날',
   '법정 기념일이에요. 이날부터 일주일은 도서관 주간이에요.', NULL, NULL,
   '2026-04-12', NULL, true),
  ('b0c4e000-0000-4000-8000-000000000003', 'day', '세계 책과 저작권의 날',
   '유네스코가 정한 책의 날이에요.', NULL, NULL,
   '2026-04-23', NULL, true),
  ('b0c4e000-0000-4000-8000-000000000004', 'day', '독서의 달',
   '9월 한 달은 독서의 달이에요.', NULL, NULL,
   '2026-09-01', '2026-09-30', true),
  ('b0c4e000-0000-4000-8000-000000000005', 'day', '한글날',
   '한글을 만든 날을 기리는 날이에요.', NULL, NULL,
   '2026-10-09', NULL, true)
ON CONFLICT (id) DO NOTHING;
