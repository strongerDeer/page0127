/**
 * 1년 돌려보기(HJ, 2026-12-07 "이거 진짜 좋을 것 같아, 성장") — 1월부터 12월까지 책장이 차오른다.
 *
 * 장면 0 = 올해가 시작될 때(지난해까지 읽은 책), 장면 1~12 = 그달 말까지 읽은 책.
 * 다 읽은 날을 모르는 책은 "예전부터 있던 책"으로 보고 처음부터 꽂는다.
 * 해만 아는 책(completed_year)은 그해 12월에 꽂는다 — 달을 모르니 끝에 둔다.
 */
export const TIMELAPSE_STEPS = 13;

export const isOnShelfBy = (
  completedOn: string | null | undefined,
  year: number,
  step: number
): boolean => {
  if (!completedOn) return true;
  const bookYear = Number(completedOn.slice(0, 4));
  if (bookYear < year) return true;
  if (bookYear > year) return false;
  const month = completedOn.length >= 7 ? Number(completedOn.slice(5, 7)) : 12;
  return month <= step;
};

export const stepLabel = (year: number, step: number) =>
  step === 0 ? `${year}년 1월 1일` : `${year}년 ${step}월`;

/**
 * 장면마다 머무는 배수 — 1월(새해 창문 글씨)은 3배로 길게(HJ 12/8), 마지막 달은 2.5배.
 * 재생과 영상 저장이 같은 규칙을 쓴다.
 */
export const stepHold = (step: number): number => {
  if (step === 1) return 3;
  if (step === TIMELAPSE_STEPS - 1) return 2.5;
  return 1;
};
