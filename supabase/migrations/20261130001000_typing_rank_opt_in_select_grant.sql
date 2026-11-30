-- 필사 "순위에 참여하기" 스위치가 늘 꺼짐으로 보이던 문제 (2026-11-30)
--
-- profiles 는 컬럼 단위 SELECT 권한이라(20261001000000) 새 칸은 따로 열어 줘야 한다.
-- typing_rank_opt_in(20261125000000)은 이 grant 가 빠져서, 로그인 사용자가 자기 값을 읽는
-- 조회(getTypingState)가 42501 로 실패 → 앱이 false 로 떨어뜨려 스위치가 꺼져 보였다.
-- 저장(set_typing_rank_opt_in)과 랭킹(get_typing_ranking)은 SECURITY DEFINER 라 정상이었다.
--
-- 로그인한 사람만 연다(비회원 화면은 이 값을 읽지 않는다).
grant select (typing_rank_opt_in) on public.profiles to authenticated;
