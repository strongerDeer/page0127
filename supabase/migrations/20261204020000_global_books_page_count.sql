-- 전체 도서(global_books)에 서점 쪽수 칸 (2026-12-04 HJ A안).
--
-- 왜: 책 상세의 "분야 · 쪽수" 줄은 지금 리더 기록(books.page_count)에서만 쪽수를 모은다.
-- 아무도 기록하지 않은 책(예: 『돈의 심리학』)은 쪽수가 비어 페이지가 더 허전해 보였다.
-- 쪽수는 리더 기록이 아니라 책 그 자체의 정보라 global_books 에 둔다.
--
-- 채우는 길:
--   새 책  — ensureProviderCatalog 가 YES24 상세(detail=Y)의 쪽수를 함께 넣는다.
--   기존 책 — scripts/backfill-book-images.mjs --fill-global-page-counts 로 한 번 채운다.
--
-- 읽기: global_books 는 이미 누구나 읽는다(Allow public read access). 쪽수는 공개 정보다.
-- 쓰기: 직접 등록 책을 낸 사용자가 자기 책 쪽수를 넣는 건 괜찮다(제목·저자와 같은 서지 정보).
--       승인된 책은 guard_catalog_submission 트리거가 service_role 외 수정을 막는다.

ALTER TABLE public.global_books
  ADD COLUMN IF NOT EXISTS page_count integer
    CHECK (page_count IS NULL OR page_count BETWEEN 1 AND 20000);

COMMENT ON COLUMN public.global_books.page_count IS
  '서점(YES24 상세) 쪽수. 비어 있으면 책 상세는 리더 기록의 최빈값으로 대신한다';
