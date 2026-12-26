/** 머리글(65px) + 여백 16 — PC 에서 sticky 목록이 붙는 위치(md:top-[81px])와 같은 값 */
export const PANEL_TOP_PX = 81;

/**
 * 목록 처음이 머리글 위로 지나간 상태면, 다시 보이게 스크롤할 거리(음수)를 준다.
 * 보이면 0 — 폰은 목록이 달력 아래라 날짜를 누를 때 늘 0 이다.
 */
export const panelScrollDelta = (panelTop: number): number =>
  Math.min(0, Math.round(panelTop) - PANEL_TOP_PX) || 0;
