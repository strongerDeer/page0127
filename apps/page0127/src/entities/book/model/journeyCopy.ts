/**
 * "지금까지의 기록" 카드 부제 — 숫자를 몸으로 느낄 수 있는 단위로 바꾼다 (HJ 간단 1, 2026-12-07).
 *
 * 전부 순수 함수다(입력 → 문자열 | null). null 은 "숫자가 아직 작아서 환산이 어색하다"는 뜻이라,
 * 부르는 쪽(카드)이 기존 부제(N년 N월부터 · 하루 평균 N쪽 …)로 되돌린다.
 * 표현(문구)은 서버 캐시 데이터에 넣지 않고 카드에서 계산한다 — journey 타입이 안 바뀌어
 * unstable_cache 옛 모양과 어긋날 일이 없다.
 */

/** 책 한 권의 책등 두께(mm). 실제 두께는 제각각이라 20mm 로 가정한다 */
const SPINE_MM = 20;
/** 신국판 세로(mm). 낱장 한 장(=2쪽)을 세로로 이어 붙인 길이 */
const PAGE_HEIGHT_MM = 225;
/** 한라산 높이(m) */
const HALLASAN_M = 1947;

const MIN_BOOKS_FOR_STACK = 25; // 50cm 부터 "쌓으면"
const MIN_PAGES_FOR_LENGTH = 100; // 11m 부터 "이으면"

const DAYS_PER_MONTH = 30;
const DAYS_PER_YEAR = DAYS_PER_MONTH * 12;

const HANGUL_COUNT = [
  '',
  '한',
  '두',
  '세',
  '네',
  '다섯',
  '여섯',
  '일곱',
  '여덟',
  '아홉',
  '열',
] as const;

/** 10 미만은 소수 한 자리(3.4), 이상은 정수 */
const formatLength = (value: number): string =>
  value < 10 ? String(Math.round(value * 10) / 10) : String(Math.round(value));

/** 누적 완독 부제 — 169권 → "쌓으면 3.4m" */
export const stackHeightCopy = (totalBooks: number): string | null => {
  if (totalBooks < MIN_BOOKS_FOR_STACK) return null;
  const meters = (totalBooks * SPINE_MM) / 1000;
  return `쌓으면 ${formatLength(meters)}m`;
};

/** 읽은 쪽수 부제 — 50,862쪽 → "이으면 5.7km, 한라산 3배" */
export const pageLengthCopy = (totalPages: number): string | null => {
  if (totalPages < MIN_PAGES_FOR_LENGTH) return null;
  // 종이 한 장이 앞뒤 2쪽이라 쪽수 ÷ 2 장을 세로로 잇는다
  const meters = ((totalPages / 2) * PAGE_HEIGHT_MM) / 1000;
  const length =
    meters >= 1000
      ? `${formatLength(meters / 1000)}km`
      : `${Math.round(meters)}m`;
  const mountains = Math.round(meters / HALLASAN_M);
  return mountains >= 1
    ? `이으면 ${length}, 한라산 ${mountains}배`
    : `이으면 ${length}`;
};

/**
 * 인생책 부제 — 실제 비율(전체 ÷ 인생책)을 반올림해 말로 바꾼다.
 * 169권 중 17권 → 9.94 → "열 권 중 한 권"
 */
export const lifeBookCopy = (
  totalBooks: number,
  lifeBookCount: number
): string | null => {
  if (totalBooks <= 0 || lifeBookCount <= 0) return null;
  const n = Math.round(totalBooks / lifeBookCount);
  if (n <= 1) return '모두 인생책';
  return n <= 10 ? `${HANGUL_COUNT[n]} 권 중 한 권` : `${n}권 중 한 권`;
};

/**
 * 예상 독서 시간 부제 — 큰 숫자(시간)와 같은 값(쪽당 1분 → 시간 반올림)에서 년월일로 푼다.
 * 1개월=30일, 일 단위까지. 1년 넘으면 두 단위까지만("1년 2개월").
 * 848시간 → 35일 → "1개월 5일"
 */
export const readingSpanCopy = (totalPages: number): string | null => {
  const hours = Math.round(totalPages / 60);
  const days = Math.floor(hours / 24);
  if (days < 1) return null;

  const years = Math.floor(days / DAYS_PER_YEAR);
  if (years > 0) {
    const months = Math.floor((days % DAYS_PER_YEAR) / DAYS_PER_MONTH);
    return months > 0 ? `${years}년 ${months}개월` : `${years}년`;
  }

  const months = Math.floor(days / DAYS_PER_MONTH);
  const restDays = days % DAYS_PER_MONTH;
  if (months === 0) return `${restDays}일`;
  return restDays > 0 ? `${months}개월 ${restDays}일` : `${months}개월`;
};

/**
 * 하단 한 줄 — 기록이 얼마나 이어졌는지.
 *
 * 예전엔 `readingYears > 0` 이 아니면 곧바로 "첫 완독부터 독서 여정이 시작돼요"였다.
 * 그런데 readingYears 는 '가장 이른 완독일부터 만 1년이 지났는가'라서, 73권을 올해 안에
 * 다 기록한 사람도 0 이 되어 "첫 완독부터"라는 거짓말이 됐다(2026-12-11).
 * 가장 이른 완독일이 있으면 1년 미만이어도 그 달을 말한다.
 *
 * readingSince 는 완독일이 하나도 없을 때 계산이 '지금 시각'(ISO, 시각 포함)을 채워 넣는다.
 * 실제 날짜는 항상 'YYYY-MM-DD' 라서 모양으로 둘을 구분한다.
 * (타입을 string | null 로 바꾸면 unstable_cache 에 남은 옛 모양과 어긋나서 모양 구분을 택했다)
 */
const DATE_ONLY = /^(\d{4})-(\d{2})-\d{2}$/;

export const journeyDurationCopy = ({
  readingSince,
  readingYears,
}: {
  readingSince: string;
  readingYears: number;
}): string => {
  if (readingYears > 0) return `${readingYears}년 동안 이어온 기록이에요.`;
  const match = DATE_ONLY.exec(readingSince);
  if (!match) return '첫 완독부터 독서 여정이 시작돼요.';
  return `${match[1]}년 ${Number(match[2])}월부터 기록해 왔어요.`;
};
