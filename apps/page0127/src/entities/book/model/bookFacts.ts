/**
 * 책 상세 "분야 · 쪽수" 줄에 쓰는 순수 함수 (HJ 2026-12-04).
 *
 * 왜 여기서 다듬나: 공급자가 주는 분류 문자열은 모양이 제각각이다.
 * - YES24: `국내도서-소설/시/희곡` (대분류 하나, '-' 로 이어 붙임)
 * - 예전 알라딘: `국내도서>소설/시/희곡>한국소설>2000년대 이후 한국소설` (여러 단계)
 * 맨 앞 "국내도서·외국도서"는 독자에게 정보가 아니고, 4단계까지 다 보이면 길기만 하다.
 */

/** 분류 맨 앞에 붙는, 독자에게 의미 없는 판매 구분 */
const STORE_PREFIXES = ['국내도서', '외국도서', 'eBook', 'ebook', '전자책'];

/** 보여 줄 최대 단계 — "소설/시/희곡 › 한국소설" 정도까지 */
const MAX_DEPTH = 2;

/**
 * 공급자 분류 → 화면용 분야. 비었거나 판매 구분만 있으면 null.
 *
 * @example
 * formatBookCategory('국내도서-소설/시/희곡') // '소설/시/희곡'
 * formatBookCategory('국내도서>소설/시/희곡>한국소설>2000년대 이후 한국소설') // '소설/시/희곡 › 한국소설'
 */
export const formatBookCategory = (
  category: string | null,
  depth: 1 | 2 = MAX_DEPTH
): string | null => {
  if (!category) return null;

  let segments = category
    .split('>')
    .map((part) => part.trim())
    .filter(Boolean);

  // 한 단계짜리(YES24)는 "판매구분-분야" 모양 — 판매 구분일 때만 '-' 로 자른다.
  // 분야 이름 자체에 '-' 가 들어갈 수 있어서 아무 '-' 에서나 자르지 않는다.
  if (segments.length === 1) {
    const [only] = segments;
    const prefix = STORE_PREFIXES.find((p) => only.startsWith(`${p}-`));
    if (prefix) {
      const path = only.slice(prefix.length + 1).trim();
      const primary = depth === 1 ? path.split('-', 1)[0].trim() : path;
      segments = [prefix, primary || path];
    }
  }

  if (segments.length > 0 && STORE_PREFIXES.includes(segments[0])) {
    segments = segments.slice(1);
  }

  const shown = segments.filter(Boolean).slice(0, depth);
  return shown.length > 0 ? shown.join(' › ') : null;
};

/**
 * 공개 기록들의 쪽수 → 이 책의 쪽수 하나(가장 많이 나온 값).
 *
 * 왜 최빈값: 쪽수는 공용 책 정보(global_books)엔 없고 리더 기록마다 서점 정보로 채워진다.
 * 대부분 같은 값이지만, 리더가 손으로 고쳤거나 다른 판본 정보가 섞이면 하나만 튈 수 있다.
 * 평균은 그 하나에 끌려가 "있지도 않은 쪽수"가 되니, 가장 많은 사람이 가진 값을 쓴다.
 * 동률이면 먼저 나온 값(최근 기록 순으로 넘겨받는다).
 */
export const pickPageCount = (
  pageCounts: (number | null | undefined)[]
): number | null => {
  const tally = new Map<number, number>();
  for (const value of pageCounts) {
    if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
      continue;
    }
    tally.set(value, (tally.get(value) ?? 0) + 1);
  }

  let best: number | null = null;
  let bestCount = 0;
  // Map 은 넣은 순서를 지키므로, 동률이면 먼저 나온 값이 남는다
  for (const [value, count] of tally) {
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
};

/** 책 상세 "이 책 정보"용 공개 기록 행 — updated_at 내림차순(최근 기록 먼저)으로 들어온다고 가정 */
export type BookFactRow = {
  user_id: string;
  status: string;
  page_count: number | null;
  is_life_book: boolean | null;
  start_date: string | null;
  completed_date: string | null;
};

export type BookFacts = {
  pageCount: number | null;
  /** 이 책을 인생책으로 꼽은 사람 수(회독해도 한 명) */
  lifeBookCount: number;
  /** 시작일~완독일 일수의 중앙값. 표본이 MIN_DURATION_SAMPLES 명 미만이면 null */
  typicalDays: number | null;
};

/**
 * "보통 N일" 을 말하려면 최소 몇 명이 있어야 하나.
 * 한 명이면 그 사람의 기록일 뿐 "보통"이 아니다 — 지어낸 일반화가 되지 않게 2명부터.
 */
export const MIN_DURATION_SAMPLES = 2;

/** 날짜 문자열 'YYYY-MM-DD' 두 개 사이 일수(당일 완독 = 1일). 순서가 뒤집혔으면 null */
export const getReadingDurationDays = (
  start: string,
  end: string
): number | null => {
  const from = Date.parse(`${start.slice(0, 10)}T00:00:00Z`);
  const to = Date.parse(`${end.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to) || to < from) return null;
  return Math.round((to - from) / 86_400_000) + 1;
};

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};

/**
 * 공개 기록 → 책 상세에 보일 사실 몇 가지. 모두 "사람 단위"로 센다(bookStats 와 같은 원칙).
 *
 * - 쪽수: 모든 행의 최빈값(pickPageCount)
 * - 인생책: is_life_book 인 사람 수
 * - 보통 걸린 기간: 사람마다 가장 최근 완독 1건의 (시작일~완독일) → 중앙값.
 *   평균이 아닌 중앙값인 이유: "1년 묵혔다 완독" 한 명이 평균을 몇 배로 끌어올린다.
 */
export const summarizeBookFacts = (rows: BookFactRow[]): BookFacts => {
  const lifeBookUsers = new Set<string>();
  const durationByUser = new Map<string, number>();

  for (const row of rows) {
    if (row.is_life_book) lifeBookUsers.add(row.user_id);

    if (
      row.status === 'completed' &&
      row.start_date &&
      row.completed_date &&
      // 최근 기록이 먼저 들어오므로 처음 본 것만 쓴다
      !durationByUser.has(row.user_id)
    ) {
      const days = getReadingDurationDays(row.start_date, row.completed_date);
      if (days !== null) durationByUser.set(row.user_id, days);
    }
  }

  const durations = [...durationByUser.values()];

  return {
    pageCount: pickPageCount(rows.map((row) => row.page_count)),
    lifeBookCount: lifeBookUsers.size,
    typicalDays:
      durations.length >= MIN_DURATION_SAMPLES ? median(durations) : null,
  };
};
