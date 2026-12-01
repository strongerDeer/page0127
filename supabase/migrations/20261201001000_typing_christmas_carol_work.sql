-- 온라인 필사 작품 추가 — 『크리스마스 캐럴』 1장 (영어 원문 / 한국어 번역)
-- 작성일: 2026-12-01
--
-- 결정 (HJ, 2026-12-01 A안):
--   - /typing/christmas-carol 새 페이지. 한 페이지에서 영어 원문(영타)·한국어 번역(한타)을 고른다.
--   - 한글 타수는 자모를 세고 영어는 글자를 세서 숫자 기준이 다르다 → 작품 id 를 언어별로 나눠
--     진행도·꾸준함·타수 랭킹을 따로 낸다: 'christmas-carol-en', 'christmas-carol-ko'.
--
-- 바뀌는 것은 work 허용 목록(CHECK) 하나뿐이다. 기록 함수(record_typing_page·record_typing_guest_page)와
-- 랭킹 함수(get_typing_ranking)는 이미 p_work 로 받고 거른다. 새 열이 없으니 grant 도 그대로다.
-- 쪽 열쇠 모양('장-쪽' / 'f:아이디')도 같다.
--
-- 제약 이름은 CREATE TABLE 의 열 CHECK 가 자동으로 붙인 '<표>_<열>_check' 다.

ALTER TABLE public.typing_records
  DROP CONSTRAINT IF EXISTS typing_records_work_check;
ALTER TABLE public.typing_records
  ADD CONSTRAINT typing_records_work_check
  CHECK (work IN ('little-prince', 'christmas-carol-en', 'christmas-carol-ko'));

ALTER TABLE public.typing_guest_scores
  DROP CONSTRAINT IF EXISTS typing_guest_scores_work_check;
ALTER TABLE public.typing_guest_scores
  ADD CONSTRAINT typing_guest_scores_work_check
  CHECK (work IN ('little-prince', 'christmas-carol-en', 'christmas-carol-ko'));
