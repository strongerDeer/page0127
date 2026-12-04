-- 서재 맨 위 성향 이름 아래 "한 줄 요약" — 최신 분석의 preference_profile.headline 을 함께 준다(2026-12-04 HJ).
--
-- 왜 방문자에게 줘도 되나: 프롬프트가 책 제목·저자 없이 쓰게 한다(분석엔 비공개 책도 들어가서).
-- AI 설명 전문(personality_description)은 숨긴 책 제목이 섞일 수 있어 여전히 주지 않는다.
-- 옛 분석(2026-12-04 이전)은 headline 이 없어 null 이다. 빈 문자열도 null 로.
--
-- 나머지는 20261025000000 그대로(근거 책은 지금 공개된 책만). 반환 칸이 바뀌므로 지우고 다시 만든다.
-- 앱은 headline 칸이 없어도(이 마이그레이션 전) 요약만 숨기고 그대로 돈다.

DROP FUNCTION IF EXISTS public.get_public_taste_history(uuid);

CREATE FUNCTION public.get_public_taste_history(p_user_id uuid)
RETURNS TABLE (
  id uuid,
  personality_type text,
  created_at timestamptz,
  analyzed_books_count integer,
  liked_topics text[],
  evidence jsonb,
  headline text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    t.id,
    t.personality_type,
    t.created_at,
    CASE WHEN auth.uid() = p_user_id THEN t.analyzed_books_count END,
    CASE
      WHEN row_number() OVER (ORDER BY t.created_at DESC) = 1
        THEN ARRAY(
          SELECT jsonb_array_elements_text(t.preference_profile -> 'liked' -> 'topics')
        )
    END,
    CASE
      WHEN row_number() OVER (ORDER BY t.created_at DESC) = 1
        THEN (
          SELECT COALESCE(jsonb_agg(e.item ORDER BY e.ord), '[]'::jsonb)
          FROM jsonb_array_elements(
            CASE
              WHEN jsonb_typeof(t.preference_profile -> 'evidence') = 'array'
                THEN t.preference_profile -> 'evidence'
              ELSE '[]'::jsonb
            END
          ) WITH ORDINALITY AS e(item, ord)
          WHERE EXISTS (
            SELECT 1
            FROM public.books b
            WHERE b.id::text = e.item ->> 'book_id'
              AND b.user_id = p_user_id
              AND (b.is_public = true OR auth.uid() = p_user_id)
          )
        )
    END,
    CASE
      WHEN row_number() OVER (ORDER BY t.created_at DESC) = 1
        THEN NULLIF(btrim(t.preference_profile ->> 'headline'), '')
    END
  FROM public.taste_analyses t
  WHERE t.user_id = p_user_id
  ORDER BY t.created_at DESC
  LIMIT 10;
$$;

-- 20260725000001_lock_down_function_privileges.sql 이후 새 함수는 기본 비공개다.
-- 비로그인 방문자도 서재를 보므로 anon 까지 연다(20261013000000 과 같다).
REVOKE EXECUTE ON FUNCTION public.get_public_taste_history(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.get_public_taste_history(uuid) TO anon, authenticated;
