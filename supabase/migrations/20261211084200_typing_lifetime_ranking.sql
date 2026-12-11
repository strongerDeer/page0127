-- 누적 필사 랭킹은 완료 날짜에 관계없이 저장된 쪽을 센다.
CREATE OR REPLACE FUNCTION public.get_typing_ranking(
  p_work text,
  p_board text,
  p_limit integer DEFAULT 100,
  p_guest_id uuid DEFAULT NULL
)
RETURNS TABLE (
  nickname text,
  is_me boolean,
  is_guest boolean,
  value integer,
  page_key text,
  is_mobile boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH member_speed AS (
    SELECT DISTINCT ON (r.user_id) r.user_id, r.best_cpm AS value, r.page_key,
      COALESCE(r.best_device = 'mobile', false) AS is_mobile
    FROM public.typing_records r
    WHERE p_board = 'speed' AND r.work = p_work AND r.best_cpm IS NOT NULL
    ORDER BY r.user_id, r.best_cpm DESC, r.completed_at DESC
  ),
  -- 기록은 회원·작품·쪽마다 한 행이라, 다시 쓴 쪽도 한 번만 센다.
  member_total AS (
    SELECT r.user_id,
      count(*)::integer AS value,
      NULL::text AS page_key,
      false AS is_mobile
    FROM public.typing_records r
    WHERE p_board <> 'speed' AND r.work = p_work
    GROUP BY r.user_id
  ),
  member_scores AS (
    SELECT * FROM member_speed
    UNION ALL
    SELECT * FROM member_total
  ),
  members AS (
    SELECT
      n.name,
      COALESCE(s.user_id = auth.uid(), false) AS is_me,
      false AS is_guest,
      s.value,
      s.page_key,
      s.is_mobile,
      s.user_id::text AS tie
    FROM member_scores s
    JOIN public.profiles p ON p.id = s.user_id
    CROSS JOIN LATERAL (
      SELECT COALESCE(NULLIF(btrim(p.nickname), ''), '독자') AS name
    ) n
    WHERE p.typing_rank_opt_in
      AND NOT COALESCE(p.is_test, false)
      AND s.value IS NOT NULL
      AND s.value > 0
  ),
  -- 비회원은 타수 탭에만. 사람(쿠키)마다 최고 타수 한 줄(닉네임은 기록 함수가 사람마다 하나로 맞춘다)
  guests AS (
    SELECT DISTINCT ON (g.guest_id)
      g.nickname AS name,
      COALESCE(g.guest_id = p_guest_id, false) AS is_me,
      true AS is_guest,
      g.best_cpm AS value,
      g.page_key,
      g.device = 'mobile' AS is_mobile,
      g.guest_id::text AS tie
    FROM public.typing_guest_scores g
    WHERE p_board = 'speed' AND g.work = p_work
    ORDER BY g.guest_id, g.best_cpm DESC, g.updated_at DESC
  ),
  everyone AS (
    SELECT * FROM members
    UNION ALL
    SELECT * FROM guests
  )
  -- 남의 닉네임은 첫 글자만 보이고 나머지는 *(최대 4개)로 가려서 내보낸다(누구나 부르는 함수라 DB에서 가린다).
  -- 내 줄만 닉네임 그대로 + is_me. user_id·쿠키 id·아이디(username)는 내보내지 않는다.
  SELECT
    CASE WHEN e.is_me THEN e.name
      ELSE left(e.name, 1) || repeat('*', LEAST(GREATEST(char_length(e.name) - 1, 1), 4))
    END AS nickname,
    e.is_me,
    e.is_guest,
    e.value,
    e.page_key,
    e.is_mobile
  FROM everyone e
  ORDER BY e.value DESC, e.tie
  LIMIT LEAST(GREATEST(p_limit, 1), 200);
$$;
