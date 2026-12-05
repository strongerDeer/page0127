-- 오늘의 문장 — 일주일에 한 번, 내가 예전에 남긴 문장을 섞는다
-- 작성일: 2026-12-05
--
-- 결정 (HJ, 2026-12-05 [기획] "매일 들어올 이유" → [개발] A+1안):
--   - 로그인한 본인에게만. 대상은 내가 book_quotes 에 적은 지 30일이 넘은 문장.
--   - 마지막으로 내 문장이 나온 날(KST)에서 7일 이상 지났으면, 그날 뽑기 결과를 내 문장으로.
--   - 30일 넘은 문장이 있는 책이 3권 미만이면 섞지 않는다(평소 오늘의 문장만).
--   - 같은 책 반복 막기: 가장 오래 안 나온 책부터(한 번도 안 나온 책이 먼저), 최근 4번 안에
--     나온 책은 건너뛴다(남은 책이 없으면 그중 가장 오래된 책). 책 안에서는 안 본 문장부터,
--     다 봤으면 가장 오래전에 본 문장부터 다시.
--   - 1월 첫 뽑기의 새해 문장(20261205000000)과 겹치면 새해 문장이 우선.
--
-- 기록 방법 — sentence_draws 에 quote_id 칸을 더한다(A안, 별도 테이블 X):
--   "하루 한 줄"을 지키는 PRIMARY KEY(user_id, draw_date) 를 그대로 쓰려고.
--   별도 테이블이면 두 테이블에 걸친 하루 한 줄을 PK 로 못 막아 잠금이 필요하고,
--   캘린더·통계가 두 곳을 합쳐 읽어야 한다.
--   - 평소 문장: sentence_id 만 있음. 내 문장: quote_id 만 있음.
--   - 내 문장을 나중에 삭제하면 quote_id 가 비어 둘 다 NULL 이 된다(그날 뽑은 기록=당근은 남는다).
--     그래서 CHECK 는 "둘 다 채워지지는 않는다"까지만 건다.
--
-- 규칙 위치 — DB 함수(1안): 지금처럼 규칙은 한 곳, 확인→저장이 한 트랜잭션.
-- 고르기는 날짜를 받는 pick_my_quote(p_user, p_today) 로 뺐다(now() 는 테스트에서 못 바꿔서).

-- =====================================================
-- 1. 기록 칸
-- =====================================================
ALTER TABLE public.sentence_draws
  ALTER COLUMN sentence_id DROP NOT NULL;

ALTER TABLE public.sentence_draws
  ADD COLUMN IF NOT EXISTS quote_id uuid
  REFERENCES public.book_quotes(id) ON DELETE SET NULL;

ALTER TABLE public.sentence_draws
  DROP CONSTRAINT IF EXISTS sentence_draws_one_source;
ALTER TABLE public.sentence_draws
  ADD CONSTRAINT sentence_draws_one_source
  CHECK (sentence_id IS NULL OR quote_id IS NULL);

COMMENT ON COLUMN public.sentence_draws.quote_id IS
  '내 문장이 나온 날의 book_quotes.id. 평소 문장 날은 NULL. sentence_id 가 NULL 인 행 = 내 문장 날(문장을 삭제했으면 둘 다 NULL)';

-- 문장 삭제 때 SET NULL 할 행을 찾는 FK 인덱스 + "이 문장 언제 나왔나" 조회
CREATE INDEX IF NOT EXISTS sentence_draws_quote_idx
  ON public.sentence_draws (quote_id)
  WHERE quote_id IS NOT NULL;

-- =====================================================
-- 2. 내 문장 고르기 — p_today 에 나올 내 문장 id. 차례가 아니거나 고를 게 없으면 NULL.
-- =====================================================
CREATE OR REPLACE FUNCTION public.pick_my_quote(p_user uuid, p_today date)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  v_last date;
  v_isbn text;
  v_pick uuid;
BEGIN
  -- 1) 일주일에 한 번 — 마지막 내 문장 날(sentence_id 가 빈 행)에서 7일이 안 지났으면 아님
  SELECT max(d.draw_date) INTO v_last
  FROM public.sentence_draws d
  WHERE d.user_id = p_user AND d.sentence_id IS NULL AND d.draw_date < p_today;

  IF v_last IS NOT NULL AND p_today - v_last < 7 THEN
    RETURN NULL;
  END IF;

  -- 2) 책 고르기 — 적은 지 30일 넘은 문장이 있는 책들 중에서
  WITH eligible AS (
    SELECT q.id, q.isbn
    FROM public.book_quotes q
    WHERE q.user_id = p_user
      AND (q.created_at AT TIME ZONE 'Asia/Seoul')::date < p_today - 30
  ),
  shown AS (
    -- 지금까지 나온 내 문장 날과 그 책, 최근 순 번호
    SELECT q.isbn, d.draw_date,
           row_number() OVER (ORDER BY d.draw_date DESC) AS nth
    FROM public.sentence_draws d
    JOIN public.book_quotes q ON q.id = d.quote_id
    WHERE d.user_id = p_user AND d.draw_date < p_today
  ),
  cand AS (
    SELECT e.isbn,
           (SELECT max(s.draw_date) FROM shown s WHERE s.isbn = e.isbn) AS last_shown,
           EXISTS (SELECT 1 FROM shown s WHERE s.isbn = e.isbn AND s.nth <= 4) AS recent
    FROM (SELECT DISTINCT isbn FROM eligible) e
  )
  SELECT b.isbn INTO v_isbn
  FROM cand b
  WHERE (SELECT count(*) FROM cand) >= 3   -- 대상 책 3권 미만이면 섞지 않는다
  ORDER BY b.recent,                         -- 최근 4번 안에 나온 책은 뒤로(남은 게 없을 때만)
           b.last_shown NULLS FIRST,         -- 한 번도 안 나온 책 → 가장 오래 안 나온 책
           random()
  LIMIT 1;

  IF v_isbn IS NULL THEN
    RETURN NULL;
  END IF;

  -- 3) 그 책 안에서 문장 고르기 — 안 본 문장 먼저(적은 순), 다 봤으면 가장 오래전에 본 것부터
  SELECT q.id INTO v_pick
  FROM public.book_quotes q
  WHERE q.user_id = p_user
    AND q.isbn = v_isbn
    AND (q.created_at AT TIME ZONE 'Asia/Seoul')::date < p_today - 30
  ORDER BY (
             SELECT max(d.draw_date) FROM public.sentence_draws d
             WHERE d.user_id = p_user AND d.quote_id = q.id AND d.draw_date < p_today
           ) NULLS FIRST,
           q.created_at,
           q.id
  LIMIT 1;

  RETURN v_pick;
END;
$$;

-- draw_daily_sentence(SECURITY DEFINER, 소유자 권한)만 부른다 — 남의 user id 로 부를 수 없게.
REVOKE ALL ON FUNCTION public.pick_my_quote(uuid, date) FROM public, anon, authenticated;

-- =====================================================
-- 3. 펼치기 — 새해 문장 > 내 문장 차례 > 평소 문장
-- =====================================================
-- 돌려주는 칸이 늘어(source, written_at) CREATE OR REPLACE 가 안 된다 → DROP 후 다시, 권한도 다시.
--   source     'daily' = 운영자 문장, 'mine' = 내가 남긴 문장
--   written_at 내 문장을 적은 시각(평소 문장은 NULL)
--   내 문장일 때 sentence_id 는 book_quotes.id, 책 제목·저자·표지는 내 서재 책(없으면 전체 도서).
DROP FUNCTION IF EXISTS public.draw_daily_sentence();

CREATE FUNCTION public.draw_daily_sentence()
RETURNS TABLE (
  draw_date date,
  sentence_id uuid,
  text text,
  book_title text,
  author text,
  translator text,
  page integer,
  isbn text,
  cover_image text,
  theme text,
  source text,
  written_at timestamptz
)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_user uuid := auth.uid();
  v_today date := (now() AT TIME ZONE 'Asia/Seoul')::date;
  v_pick uuid;
  v_quote uuid;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'login required' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.sentence_draws d
    WHERE d.user_id = v_user AND d.draw_date = v_today
  ) THEN
    v_pick := public.pick_daily_sentence(v_user, v_today);

    -- 새해 문장이 골라졌으면 그게 우선. 아니면 내 문장 차례인지 본다.
    IF v_pick IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.daily_sentences s
      WHERE s.id = v_pick AND s.theme = 'newyear'
    ) THEN
      v_quote := public.pick_my_quote(v_user, v_today);
    END IF;

    -- 동시에 두 요청이 여기까지 와도 PRIMARY KEY 가 하나만 받는다
    IF v_quote IS NOT NULL THEN
      INSERT INTO public.sentence_draws (user_id, draw_date, quote_id)
      VALUES (v_user, v_today, v_quote)
      ON CONFLICT (user_id, draw_date) DO NOTHING;
    ELSIF v_pick IS NOT NULL THEN
      INSERT INTO public.sentence_draws (user_id, draw_date, sentence_id)
      VALUES (v_user, v_today, v_pick)
      ON CONFLICT (user_id, draw_date) DO NOTHING;
    END IF;
  END IF;

  RETURN QUERY
  SELECT d.draw_date,
         coalesce(s.id, q.id),
         coalesce(s.text, q.text),
         coalesce(s.book_title, mb.title, g.title, '내 서재의 책'),
         CASE WHEN s.id IS NOT NULL THEN s.author ELSE coalesce(mb.author, g.author) END,
         s.translator,
         coalesce(s.page, q.page),
         coalesce(s.isbn, q.isbn),
         CASE WHEN s.id IS NOT NULL THEN s.cover_image ELSE coalesce(mb.cover_image, g.cover_image) END,
         s.theme,
         CASE WHEN s.id IS NOT NULL THEN 'daily' ELSE 'mine' END,
         q.created_at
  FROM public.sentence_draws d
  LEFT JOIN public.daily_sentences s ON s.id = d.sentence_id
  LEFT JOIN public.book_quotes q ON q.id = d.quote_id
  -- 재독이면 같은 책이 여러 줄일 수 있다 → 가장 최근 줄 하나
  LEFT JOIN LATERAL (
    SELECT b.title, b.author, b.cover_image
    FROM public.books b
    WHERE b.user_id = d.user_id AND b.isbn = q.isbn
    ORDER BY b.created_at DESC
    LIMIT 1
  ) mb ON q.id IS NOT NULL
  LEFT JOIN public.global_books g ON g.isbn = q.isbn
  WHERE d.user_id = v_user AND d.draw_date = v_today
    -- 오늘 나온 내 문장을 삭제했으면 돌려줄 문장이 없다
    AND (s.id IS NOT NULL OR q.id IS NOT NULL);
END;
$$;

REVOKE ALL ON FUNCTION public.draw_daily_sentence() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.draw_daily_sentence() TO authenticated;
