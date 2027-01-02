/** 'YYYY-MM' → 그 달에 저장한 문장 수와 오늘의 문장 뽑기 횟수 */
export type SentenceMonthCounts = Record<
  string,
  { saved: number; drawn: number }
>;

const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;

/** timestamptz → 한국 시간 기준 'YYYY-MM' (자정 무렵 적은 문장이 전날 달로 밀리지 않게) */
const toSeoulMonth = (timestamp: string) =>
  new Date(new Date(timestamp).getTime() + SEOUL_OFFSET_MS)
    .toISOString()
    .slice(0, 7);

// 내 문장에 저장한 기록만 센다. 뽑은 날짜는 저장일과 다를 수 있다.
export const countSentencesByMonth = (
  quoteCreatedAts: string[],
  drawDates: string[] = []
): SentenceMonthCounts => {
  const counts: SentenceMonthCounts = {};
  const add = (month: string, kind: 'saved' | 'drawn') => {
    counts[month] ??= { saved: 0, drawn: 0 };
    counts[month][kind]++;
  };
  quoteCreatedAts.forEach((ts) => add(toSeoulMonth(ts), 'saved'));
  drawDates.forEach((date) => add(date.slice(0, 7), 'drawn'));
  return counts;
};
