export const RATING_LABEL_FALLBACK = '별점 없음';

/** 2026-03-05 → "2026년 3월 5일에 다 읽음", 2026 → "2026년에 다 읽음" */
export const formatCompletedOn = (completedOn: string) => {
  const [year, month, day] = completedOn.split('-').map(Number);
  if (!month) return `${year}년에 다 읽음`;
  return `${year}년 ${month}월 ${day}일에 다 읽음`;
};
