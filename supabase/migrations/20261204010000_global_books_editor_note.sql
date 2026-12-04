-- 책 상세 "page0127. 에디터" 칸 — HJ가 직접 쓴 짧은 글(이런 분께 권해요·읽기 전에 알아 두면 좋은 것) (2026-12-04 HJ).
--
-- 왜 global_books 열인가: 노트는 리더 기록이 아니라 "책 그 자체"에 붙는다. 책마다 코드 파일로 두면
-- 글 하나 고칠 때마다 배포해야 해서, 어드민에서 쓰고 저장 즉시(revalidate) 보이게 한다.
-- 리더 한 줄평과 섞이지 않게 별도 열이다 — 한 줄평 수·별점 분포에는 넣지 않는다(지어낸 후기 금지 원칙).
--
-- 읽기: global_books 는 이미 누구나 읽는다(Allow public read access). 공개해도 되는 글만 담는다.
-- 쓰기: authenticated 의 열 단위 update 권한(title, author, …)에 넣지 않는다 → 어드민 서버 액션(service_role)만.
--       guard_catalog_submission 트리거도 service_role 이 아니면 막는다.

ALTER TABLE public.global_books
  ADD COLUMN IF NOT EXISTS editor_note text
    CHECK (editor_note IS NULL OR char_length(btrim(editor_note)) BETWEEN 1 AND 300),
  ADD COLUMN IF NOT EXISTS editor_note_updated_at timestamptz;

COMMENT ON COLUMN public.global_books.editor_note IS
  'page0127. 에디터 노트 — 어드민이 쓴 300자 이내 소개. 리더 기록 아님';

-- ⚠️ authenticated 에게 global_books 표 단위 UPDATE·INSERT 권한이 있다(직접 등록 책 제출·수정 정책 때문).
-- 열 권한만으로는 못 막으므로, service_role 이 아니면 노트 두 열을 손대지 못하게 트리거로 되돌린다.
-- 안 막으면: 직접 등록한 책에 사용자가 노트를 써 두고 → 승인되면 "page0127. 에디터" 라벨로 보인다(사칭).
CREATE OR REPLACE FUNCTION public.guard_global_book_editor_note()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    IF tg_op = 'INSERT' THEN
      NEW.editor_note := NULL;
      NEW.editor_note_updated_at := NULL;
    ELSE
      NEW.editor_note := OLD.editor_note;
      NEW.editor_note_updated_at := OLD.editor_note_updated_at;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_global_book_editor_note ON public.global_books;
CREATE TRIGGER guard_global_book_editor_note
  BEFORE INSERT OR UPDATE ON public.global_books
  FOR EACH ROW EXECUTE FUNCTION public.guard_global_book_editor_note();
