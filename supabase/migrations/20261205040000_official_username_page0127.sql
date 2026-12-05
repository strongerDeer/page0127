-- 'page0127' 아이디를 운영자만 붙일 수 있게 한다 (공식 서재 /page0127).
--
-- 배경
--   서비스 계정의 진짜 서재를 /page0127 에 열기로 했다(12/5).
--   그런데 'page0127' 은 예약어라 CHECK 제약 profiles_username_not_reserved 가
--   운영자까지 막는다.
--
-- 왜 예약어 목록에서 빼지 않나
--   로그인한 사용자는 브라우저에서 자기 profiles 행을 직접 UPDATE 할 수 있다
--   (RLS 는 행만 보고 칸은 못 막는다). 서버 액션의 화면 검사(username.ts)는
--   이 경로를 거치지 않으므로, DB 목록에서 빼는 순간 누구나 page0127 을
--   가져갈 수 있다. 그래서 목록은 그대로 두고 "누가 넣는지"를 본다.
--
-- 왜 CHECK 를 트리거로 바꾸나
--   CHECK 는 값만 보고 요청한 역할을 모른다. "운영자만 예외"는 역할을 봐야 하므로
--   같은 검사를 BEFORE 트리거로 옮기고, 예외 한 가지만 더한다.
--     · 단어: 'page0127' 하나만 (실수로 'admin' 등을 붙이지 못하게)
--     · 역할: service_role 키, 또는 대시보드 SQL 편집기(postgres)
--   일반 사용자(anon·authenticated)는 지금과 똑같이 막힌다.
--
-- is_reserved_username() 과 TS RESERVED_USERNAMES 는 바꾸지 않는다
-- (reservedRoutes.test.ts 의 두 목록 비교도 그대로 통과한다).

CREATE OR REPLACE FUNCTION enforce_username_not_reserved()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  -- 아이디가 없거나 예약어가 아니면 통과 (대부분의 저장이 여기서 끝난다)
  IF NEW.username IS NULL OR NOT is_reserved_username(NEW.username) THEN
    RETURN NEW;
  END IF;

  -- 이미 가진 아이디를 그대로 다시 보내는 저장(닉네임만 수정 등)은 통과.
  -- 이 줄이 없으면 공식 계정이 프로필을 저장할 때마다 막힌다.
  IF TG_OP = 'UPDATE' AND NEW.username IS NOT DISTINCT FROM OLD.username THEN
    RETURN NEW;
  END IF;

  -- 운영자만 공식 아이디를 붙일 수 있다.
  -- SECURITY INVOKER 라 current_user 는 요청한 역할 그대로다
  -- (PostgREST 요청은 anon/authenticated 로 바뀌어 들어온다).
  IF lower(NEW.username) = 'page0127'
     AND (auth.role() = 'service_role' OR current_user IN ('postgres', 'supabase_admin')) THEN
    RETURN NEW;
  END IF;

  -- 예전 CHECK 와 같은 오류 코드(23514)를 쓴다.
  -- updateUsernameAction 이 이 코드를 "쓸 수 없는 아이디예요"로 바꿔 보여 준다.
  RAISE EXCEPTION 'profiles_username_not_reserved'
    USING ERRCODE = 'check_violation',
          HINT = '쓸 수 없는 아이디입니다.';
END;
$$;

REVOKE ALL ON FUNCTION enforce_username_not_reserved() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS profiles_username_not_reserved ON profiles;

-- INSERT 는 늘, UPDATE 는 username 칸을 보낼 때만 검사한다
CREATE TRIGGER profiles_username_not_reserved
  BEFORE INSERT OR UPDATE OF username ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION enforce_username_not_reserved();

-- 트리거가 같은 검사를 맡았으므로 CHECK 는 내린다
-- (남겨 두면 운영자 UPDATE 도 CHECK 에서 막힌다)
ALTER TABLE profiles
  DROP CONSTRAINT IF EXISTS profiles_username_not_reserved;
