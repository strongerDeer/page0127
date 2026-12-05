-- 오늘의 문장 — 1월 첫 뽑기엔 '새해' 묶음에서 뽑는다
-- 작성일: 2026-12-05
--
-- 결정 (HJ, 2026-12-04):
--   - 문장에 꼬리표 칸(theme)을 둔다. 지금은 'newyear' 하나뿐, 나머지는 NULL(평소 묶음).
--   - 회원: 그해(KST) 첫 뽑기이면서 1월이면 새해 묶음 중 안 본 것. 다 봤으면 평소 묶음.
--           2월 이후의 첫 뽑기는 평소 묶음.
--   - 비회원: 기록이 없어 '첫 뽑기'를 알 수 없다 → 1월 내내 새해 묶음.
--   - 평소 뽑기에서는 새해 묶음을 뺀다(6월에 새해 문장이 나오지 않게).
--   - 결과 화면이 "2027 첫 문장"인지 알 수 있게 두 함수가 문장의 theme 도 돌려준다
--     (규칙은 이 함수 한 곳에만 두고, 앱은 결과만 읽는다).
--
-- 문장 자체는 여기 넣지 않는다 — 공개 리포라서. 어드민 CSV 올리기(theme 열)로 넣는다.
-- 반환 모양이 바뀌어 CREATE OR REPLACE 가 안 된다 → DROP 후 다시 만들고 권한도 다시 준다.
--
-- "어떤 문장을 고를까"는 날짜를 인자로 받는 pick_* 함수로 뺐다. now() 는 테스트에서 바꿀 수 없어
-- 1월 규칙을 확인할 길이 없기 때문이다. pick_* 는 누구에게도 실행 권한을 주지 않는다 —
-- draw_* (SECURITY DEFINER, 소유자 권한)만 부른다. 그래서 남의 user id 를 넣어 부를 수 없다.

-- =====================================================
-- 1. 꼬리표 칸
-- =====================================================
ALTER TABLE public.daily_sentences
  ADD COLUMN IF NOT EXISTS theme text
  CHECK (theme IS NULL OR theme IN ('newyear'));

COMMENT ON COLUMN public.daily_sentences.theme IS
  '특별한 묶음 꼬리표. newyear = 1월 첫 뽑기(회원)·1월 내내(비회원) 전용. NULL = 평소 묶음';

-- 뽑을 때마다 "활성 + 이 묶음"으로 거른다
CREATE INDEX IF NOT EXISTS daily_sentences_active_theme_idx
  ON public.daily_sentences (theme)
  WHERE is_active;

-- =====================================================
-- 2. 회원 — 고르기
-- =====================================================
-- p_today 에 뽑을 문장 id. 고를 게 없으면 NULL.
CREATE OR REPLACE FUNCTION public.pick_daily_sentence(p_user uuid, p_today date)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  v_pick uuid;
BEGIN
  -- 1월이고 올해 뽑은 기록이 하나도 없으면 = 1월 첫 뽑기 → 새해 묶음 중 안 본 것
  IF extract(month FROM p_today) = 1 AND NOT EXISTS (
    SELECT 1 FROM public.sentence_draws d
    WHERE d.user_id = p_user
      AND d.draw_date >= date_trunc('year', p_today)::date
      AND d.draw_date < p_today
  ) THEN
    SELECT s.id INTO v_pick
    FROM public.daily_sentences s
    WHERE s.is_active
      AND s.theme = 'newyear'
      AND NOT EXISTS (
        SELECT 1 FROM public.sentence_draws d
        WHERE d.user_id = p_user AND d.sentence_id = s.id
      )
    ORDER BY random()
    LIMIT 1;
  END IF;

  -- 평소 묶음 — 안 본 것 먼저, 다 봤으면 전체에서 다시
  IF v_pick IS NULL THEN
    SELECT s.id INTO v_pick
    FROM public.daily_sentences s
    WHERE s.is_active
      AND s.theme IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.sentence_draws d
        WHERE d.user_id = p_user AND d.sentence_id = s.id
      )
    ORDER BY random()
    LIMIT 1;
  END IF;

  IF v_pick IS NULL THEN
    SELECT s.id INTO v_pick
    FROM public.daily_sentences s
    WHERE s.is_active AND s.theme IS NULL
    ORDER BY random()
    LIMIT 1;
  END IF;

  RETURN v_pick;
END;
$$;

REVOKE ALL ON FUNCTION public.pick_daily_sentence(uuid, date) FROM public, anon, authenticated;

-- =====================================================
-- 3. 회원 — 펼치기 (규칙은 20261109000200 그대로, 고르기만 pick_daily_sentence 로)
-- =====================================================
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
  theme text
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
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'login required' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.sentence_draws d
    WHERE d.user_id = v_user AND d.draw_date = v_today
  ) THEN
    v_pick := public.pick_daily_sentence(v_user, v_today);

    IF v_pick IS NOT NULL THEN
      -- 동시에 두 요청이 여기까지 와도 PRIMARY KEY 가 하나만 받는다
      INSERT INTO public.sentence_draws (user_id, draw_date, sentence_id)
      VALUES (v_user, v_today, v_pick)
      ON CONFLICT (user_id, draw_date) DO NOTHING;
    END IF;
  END IF;

  RETURN QUERY
  SELECT d.draw_date, s.id, s.text, s.book_title, s.author, s.translator, s.page, s.isbn, s.cover_image, s.theme
  FROM public.sentence_draws d
  JOIN public.daily_sentences s ON s.id = d.sentence_id
  WHERE d.user_id = v_user AND d.draw_date = v_today;
END;
$$;

REVOKE ALL ON FUNCTION public.draw_daily_sentence() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.draw_daily_sentence() TO authenticated;

-- =====================================================
-- 4. 비회원 — 고르기 (열쇠 + 날짜로 한 문장. 1월이면 새해 묶음)
-- =====================================================
CREATE OR REPLACE FUNCTION public.pick_public_sentence(p_key text, p_today date)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_theme text;
  v_count integer;
  v_offset integer;
  v_pick uuid;
BEGIN
  -- 1월이고 새해 문장이 있으면 새해 묶음. 없으면(아직 안 올렸으면) 평소 묶음
  IF extract(month FROM p_today) = 1 AND EXISTS (
    SELECT 1 FROM public.daily_sentences WHERE is_active AND theme = 'newyear'
  ) THEN
    v_theme := 'newyear';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.daily_sentences s
  WHERE s.is_active AND s.theme IS NOT DISTINCT FROM v_theme;
  IF v_count = 0 THEN
    RETURN NULL;
  END IF;

  -- hashtext 는 음수도 나온다 → 절댓값. bigint 로 올려 -2147483648 의 abs 넘침을 피한다.
  v_offset := (abs(hashtext(p_today::text || ':' || p_key)::bigint) % v_count)::integer;

  SELECT s.id INTO v_pick
  FROM public.daily_sentences s
  WHERE s.is_active AND s.theme IS NOT DISTINCT FROM v_theme
  ORDER BY s.id
  OFFSET v_offset
  LIMIT 1;

  RETURN v_pick;
END;
$$;

REVOKE ALL ON FUNCTION public.pick_public_sentence(text, date) FROM public, anon, authenticated;

-- =====================================================
-- 5. 비회원 — 펼치기 (20261124000300 그대로, 고르기만 pick_public_sentence 로)
-- =====================================================
DROP FUNCTION IF EXISTS public.draw_public_sentence(text);

CREATE FUNCTION public.draw_public_sentence(p_key text)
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
  theme text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Seoul')::date;
  v_pick uuid;
BEGIN
  -- 열쇠는 브라우저가 만든 짧은 무작위 문자열이다. 이상한 값은 받지 않는다.
  IF p_key IS NULL OR p_key !~ '^[A-Za-z0-9_-]{8,64}$' THEN
    RAISE EXCEPTION 'invalid key' USING ERRCODE = '22023';
  END IF;

  v_pick := public.pick_public_sentence(p_key, v_today);
  IF v_pick IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT v_today, s.id, s.text, s.book_title, s.author, s.translator, s.page, s.isbn, s.cover_image, s.theme
  FROM public.daily_sentences s
  WHERE s.id = v_pick;
END;
$$;

REVOKE ALL ON FUNCTION public.draw_public_sentence(text) FROM public;
GRANT EXECUTE ON FUNCTION public.draw_public_sentence(text) TO anon, authenticated;
