-- 띠지 배너(hero_slides)에 남아 있던 옛 표지 열을 지운다 — expand → migrate → contract 의 마지막 단계.
--
-- 2026-12-01 HJ "배너랑 표지 분리": 표지는 cover_themes 표로 옮겼다(20261201003000_cover_themes,
-- 같은 id 로 복사). 그 뒤 코드(#656·#661)는 이 열들을 읽지도 쓰지도 않고, 운영 배포(release)에도 들어갔다.
-- 배포 전에 지우면 운영에서 돌던 옛 코드가 없는 열을 읽어 깨지므로, 배포를 확인한 뒤에 지운다.
--
-- 열에 걸린 CHECK(hero_slides_cover_style_check·hero_slides_art_range_check)는 열과 함께 사라진다.
-- 지난 수정 기록(hero_slide_events.changes)의 cover_* 키는 기록이라 그대로 둔다.

ALTER TABLE hero_slides
  DROP COLUMN IF EXISTS cover_style,
  DROP COLUMN IF EXISTS cover_bg,
  DROP COLUMN IF EXISTS cover_fg,
  DROP COLUMN IF EXISTS cover_title,
  DROP COLUMN IF EXISTS show_number,
  DROP COLUMN IF EXISTS art_url,
  DROP COLUMN IF EXISTS art_x,
  DROP COLUMN IF EXISTS art_y,
  DROP COLUMN IF EXISTS art_w;
