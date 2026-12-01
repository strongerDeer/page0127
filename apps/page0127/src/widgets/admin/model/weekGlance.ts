import {
  addDays,
  type DateRange,
  kstYesterday,
  parseDateRange,
  previousRange,
} from '@/shared/lib/admin/dateRange';

/**
 * '이번 주 한눈에' 기간 (HJ 12/1: 어제까지 7일 vs 그 앞 7일).
 *
 * 달력 주(월~오늘) 대신 "끝난 7일"을 쓰는 이유: 월요일 아침에도 칸이 다 차 있고,
 * 오늘(집계 중)을 빼야 지난주와 같은 조건으로 견줄 수 있다(dateRange.comparableRange 와 같은 원칙).
 *
 * 검색(Search Console)만 3일 앞당긴다 — 검색 데이터는 2~3일 늦게 들어와, 어제까지로 자르면
 * 이번 주 끝 며칠이 비어 "검색이 줄었다"로 잘못 읽힌다.
 */
export const SEARCH_LAG_DAYS = 3;

export type GlanceRanges = {
  current: DateRange;
  previous: DateRange;
  searchCurrent: DateRange;
  searchPrevious: DateRange;
};

const sevenDaysEnding = (to: string, now: Date): DateRange =>
  parseDateRange({ range: 'custom', from: addDays(to, -6), to }, now);

export const glanceRanges = (now: Date): GlanceRanges => {
  const yesterday = kstYesterday(now);
  const current = sevenDaysEnding(yesterday, now);
  const searchCurrent = sevenDaysEnding(
    addDays(yesterday, -SEARCH_LAG_DAYS),
    now
  );
  return {
    current,
    previous: previousRange(current),
    searchCurrent,
    searchPrevious: previousRange(searchCurrent),
  };
};

export type GlanceDelta = {
  /** 화면 글자 — '+12%' · '−3' · '±0' */
  text: string;
  direction: 'up' | 'down' | 'flat';
};

const sign = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '±');

/**
 * 지난주 대비. 작은 숫자(앞이 10 미만)는 %가 과장되니 차이(명·건)로 쓴다 —
 * 2 → 4 를 "+100%"로 쓰면 큰일 난 것처럼 보인다.
 */
export const glanceDelta = (cur: number, prev: number): GlanceDelta => {
  const diff = cur - prev;
  const direction = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';
  if (prev >= 10) {
    const p = Math.round((cur / prev - 1) * 100);
    return { text: `${sign(p)}${Math.abs(p)}%`, direction };
  }
  return {
    text: `${sign(diff)}${Math.abs(Math.round(diff * 10) / 10)}`,
    direction,
  };
};

/** 비율끼리 — %p(퍼센트 포인트)로. 둘 중 하나라도 없으면 null */
export const glanceRateDelta = (
  cur: number | null,
  prev: number | null
): GlanceDelta | null => {
  if (cur === null || prev === null) return null;
  const p = Math.round((cur - prev) * 100);
  return {
    text: `${sign(p)}${Math.abs(p)}%p`,
    direction: p > 0 ? 'up' : p < 0 ? 'down' : 'flat',
  };
};
