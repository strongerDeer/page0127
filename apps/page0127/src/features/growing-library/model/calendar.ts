/**
 * 벽걸이 달력(HJ 12/8 "달력도 넣자") — 그달 달력에 책을 다 읽은 날마다 도장을 찍는다.
 * 기록이 방을 꾸미는 page0127. 서재답게, 달력도 "이번 달 내가 읽은 날"을 보여준다.
 */
export const DESK_CALENDAR = { w: 23.5, h: 21 } as const;

export type CalendarMonth = {
  year: number;
  /** 1~12 */
  month: number;
  /** 오늘(그달일 때만), 아니면 null */
  today: number | null;
  /** 책을 다 읽은 날(중복 없이, 오름차순) */
  doneDays: number[];
  /** 이달에 오늘의 문장을 뽑은 날 */
  sentenceDays?: number[];
  /** 달력에서 오늘 문장을 다시 볼 수 있는지 여부 */
  hasTodaySentence?: boolean;
};

/** 그달 1일의 요일(0 = 일요일)과 날 수 */
export const monthShape = (year: number, month: number) => ({
  firstWeekday: new Date(Date.UTC(year, month - 1, 1)).getUTCDay(),
  days: new Date(Date.UTC(year, month, 0)).getUTCDate(),
});

/** 다 읽은 날짜('YYYY-MM-DD')들 중 그달에 해당하는 날 — 연도만·월까지만 있는 기록은 날을 몰라 뺀다 */
export const doneDaysIn = (
  completedOns: (string | null | undefined)[],
  year: number,
  month: number
): number[] => {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  const days = completedOns
    .filter((date): date is string => !!date && date.startsWith(prefix))
    .map((date) => Number(date.slice(prefix.length, prefix.length + 2)))
    .filter((day) => day >= 1 && day <= 31);
  return [...new Set(days)].sort((a, b) => a - b);
};
