-- 책 이야기(/blog) 글 종류 3가지 — kind
-- 작성일: 2026-12-07
--
-- 왜 (HJ, 2026-12-07 B안):
--   꼬리표가 "책 한 권 / 독서 이야기" 2가지라, 독서 이야기에 통계·책 속 장소·제작기가 섞였다.
--   3가지로 나눈다: review(책 후기) / info(독서 정보) / making(만든 이야기).
--   기존 칸(book_id + is_review)으로는 못 나눈다 — 대온실(정보 글)과 필사 제작기가 둘 다
--   "책 있음 + is_review false" 로 값이 같다. 그래서 칸을 하나 더 둔다.
--
-- 순서(expand → migrate → contract):
--   1) 이 파일: kind 를 추가하고 기존 행을 채운다. is_review 는 그대로 둔다
--      → 운영 db push 후 배포 전까지 옛 코드가 is_review 를 읽어도 깨지지 않는다
--   2) 새 코드는 kind 만 읽고, 저장할 때 is_review 도 kind = 'review' 로 맞춰 둔다
--   3) 나중에 별도 마이그레이션으로 is_review 를 지운다

ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'review'
  CHECK (kind IN ('review', 'info', 'making'));

-- 기존 행 채우기:
--   책 + 독후감 → review(기본값 그대로) / 그 밖은 info / 필사 제작기만 making
UPDATE public.stories
   SET kind = 'info'
 WHERE book_id IS NULL OR is_review = false;

UPDATE public.stories
   SET kind = 'making'
 WHERE slug = 'little-prince-online-typing';

-- 책 후기는 책이 있어야 한다(책 카드·"독후감" 제목·책 정보 페이지 카드가 책을 전제로 한다)
ALTER TABLE public.stories
  ADD CONSTRAINT stories_review_needs_book CHECK (kind <> 'review' OR book_id IS NOT NULL);

COMMENT ON COLUMN public.stories.kind IS '글 종류 — review 책 후기 / info 독서 정보 / making 만든 이야기. 목록 꼬리표·"독후감" 제목(review 만)';
COMMENT ON COLUMN public.stories.is_review IS '옛 칸(20261127004000) — kind 로 대체, kind = review 와 같게 저장. 정리 예정';
