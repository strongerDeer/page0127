-- 책 문장 글자 수 200 → 1000자 (노션 문장 한꺼번에 붙여넣기, HJ 결정 2026-12-04)
--
-- 왜: 읽는 동안 노션에 적어 두고 몰아서 옮기는 경우 한 인용이 여러 문단이다
--   (HJ 실제 예: 『모순』 295쪽 인용 약 460자). 200자로는 잘라서 여러 개로 나눠야 했다.
-- 폼 숫자(entities/quote/model/quoteInput.ts QUOTE_MAX_LENGTH)와 같아야 한다.
-- 늘리기만 하므로 기존 행은 모두 새 CHECK 를 통과한다.
--
-- 이름 없이 만든 CHECK 라 Postgres 기본 이름(book_quotes_text_check)을 쓴다.

ALTER TABLE public.book_quotes
  DROP CONSTRAINT IF EXISTS book_quotes_text_check;

ALTER TABLE public.book_quotes
  ADD CONSTRAINT book_quotes_text_check
  CHECK (char_length(btrim(text)) BETWEEN 1 AND 1000);
