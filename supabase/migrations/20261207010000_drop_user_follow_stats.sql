-- user_follow_stats 뷰 삭제 (2026-12-07, 2단계)
--
-- 1단계(20261207000000, PR #755)에서 앱이 get_follow_counts 함수로 옮겨 갔다.
-- 이 뷰는 FROM auth.users + 만든 사람 권한 + anon SELECT 라 Supabase 경고
-- auth_users_exposed(CRITICAL)의 원인이었다. 이제 쓰는 곳이 없으니 지운다.
--
-- ⚠️ 운영 db push 는 #755 가 운영에 배포된 뒤에 한다. 먼저 지우면 옛 앱의 팔로우 숫자가 깨진다.

drop view if exists public.user_follow_stats;
