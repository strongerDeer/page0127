-- 아침 9시 알림 크론(/api/cron/daily-notices)이 보내는 알림 종류 추가
-- 작성일: 2026-12-05 (HJ [기획] 알림 정리 → [개발])
--
-- 왜:
--   주간 회상(weekly_recap)은 끄고(#722), 받을 이유가 있는 알림만 남긴다.
--   서재 위에 쌓이던 소식 카드(공지·연말 응원)도 알림으로 옮긴다(HJ 12/5 "서재에 많이 쌓여").
--
-- 새 종류 (모두 서비스가 '나'에게 보내는 알림: actor = 본인, 문장은 message 에)
--   on_this_day     N년 전 오늘 다 읽은 책 + 그때 남긴 한 줄 평 (주 1회까지)
--   story_published 내 서재에 있는 책의 책 이야기가 올라옴 (공개 다음 날 9시)
--   dormant_story   30일 동안 안 들어온 사람에게 그사이 올라온 책 이야기 (다시 들어오기 전까지 한 번)
--   service_notice  새 기능 공지 (/updates 기록과 같은 글)
--   year_cheer      연말 응원 선물 도착 (12월, 안 연 사람에게 한 번)
--
-- 새 표는 만들지 않는다(HJ 12/5 A): "주 1회·하루 1개·이미 보냄" 판단은 이 notifications 표를 조회해서 한다.
-- 'weekly_recap' 은 이미 받은 행이 남아 있어 그대로 둔다.
-- 넣는 건 크론(service_role)만 한다 — 사용자 INSERT 정책은 바꾸지 않는다.

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'follow', 'comment', 'like', 'reading_reminder', 'weekly_recap', 'reading_nudge', 'chemistry',
    'on_this_day', 'story_published', 'dormant_story', 'service_notice', 'year_cheer'
  ));
