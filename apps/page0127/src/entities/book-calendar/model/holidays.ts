/** 날짜('YYYY-MM-DD') → 화면에 쓸 공휴일 이름 */
export type HolidayTable = Readonly<Record<string, string>>;

/**
 * 공휴일 대체 날짜표 — API(특일 정보, api/getHolidays.ts)가 실패하거나
 * 키가 없거나 그 해 자료가 아직 없을 때만 쓴다(12/23 HJ: API 자동 + 실패 대비).
 * 일정(book_events)과 달리 어드민 입력은 없다.
 *
 * 출처: 한국천문연구원 달력자료(astro.kasi.re.kr/kor/life/post/calendarData?year=YYYY),
 * 월력요항 공식 발표 전 참고 자료. 표에 없는 해 + API 실패면 일요일만 빨강(에러 없음).
 */
export const HOLIDAYS: HolidayTable = {
  // 2026 (12월분만 확인)
  '2026-12-25': '성탄절',

  // 2027
  '2027-01-01': '신정',
  '2027-02-06': '설날 연휴',
  '2027-02-07': '설날',
  '2027-02-08': '설날 연휴',
  '2027-02-09': '대체공휴일',
  '2027-03-01': '삼일절',
  '2027-05-01': '노동절',
  '2027-05-03': '대체공휴일',
  '2027-05-05': '어린이날',
  '2027-05-13': '부처님오신날',
  '2027-06-06': '현충일',
  '2027-07-17': '제헌절',
  '2027-07-19': '대체공휴일',
  '2027-08-15': '광복절',
  '2027-08-16': '대체공휴일',
  '2027-09-14': '추석 연휴',
  '2027-09-15': '추석',
  '2027-09-16': '추석 연휴',
  '2027-10-03': '개천절',
  '2027-10-04': '대체공휴일',
  '2027-10-09': '한글날',
  '2027-10-11': '대체공휴일',
  '2027-12-25': '성탄절',
  '2027-12-27': '대체공휴일',

  // 2028
  '2028-01-01': '신정',
  '2028-01-26': '설날 연휴',
  '2028-01-27': '설날',
  '2028-01-28': '설날 연휴',
  '2028-03-01': '삼일절',
  '2028-04-12': '국회의원 선거일',
  '2028-05-01': '노동절',
  '2028-05-02': '부처님오신날',
  '2028-05-05': '어린이날',
  '2028-06-06': '현충일',
  '2028-07-17': '제헌절',
  '2028-08-15': '광복절',
  '2028-10-02': '추석 연휴',
  '2028-10-03': '개천절',
  '2028-10-04': '추석 연휴',
  '2028-10-05': '대체공휴일',
  '2028-10-09': '한글날',
  '2028-12-25': '성탄절',
};

/** 'YYYY-MM-DD' 가 공휴일이면 이름, 아니면 null */
export const holidayName = (
  day: string,
  table: HolidayTable = HOLIDAYS
): string | null => table[day] ?? null;

/** 숫자를 빨갛게 칠할 날 — 일요일 또는 공휴일 */
export const isRedDay = (
  day: string,
  table: HolidayTable = HOLIDAYS
): boolean =>
  new Date(`${day}T00:00:00Z`).getUTCDay() === 0 ||
  holidayName(day, table) !== null;

/** API 이름 → 달력 칸에 쓸 짧은 이름 */
const DISPLAY_NAME: Record<string, string> = {
  '1월1일': '신정',
  기독탄신일: '성탄절',
};

type RestDeItem = {
  dateName?: unknown;
  isHoliday?: unknown;
  locdate?: unknown;
};

/**
 * 한국천문연구원 특일 정보 getRestDeInfo(_type=json) 응답 → 날짜표.
 * 모양이 이상하거나 오류 코드면 던진다 — 호출하는 쪽(unstable_cache)이 실패를 캐시하지 않게.
 *
 * 공공데이터포털 JSON 의 버릇: 결과가 하나면 item 이 배열이 아니라 객체, 없으면 items 가 ''.
 */
export const parseRestDeInfo = (json: unknown): Record<string, string> => {
  const response = (json as { response?: Record<string, unknown> } | null)
    ?.response;
  const header = response?.header as { resultCode?: unknown } | undefined;
  if (!response || header?.resultCode !== '00') {
    throw new Error(
      `특일 정보 API 오류: ${JSON.stringify(header ?? json).slice(0, 200)}`
    );
  }
  const items = (response.body as { items?: unknown } | undefined)?.items;
  if (!items) return {};
  const raw = (items as { item?: unknown }).item;
  const list: RestDeItem[] = Array.isArray(raw) ? raw : raw ? [raw] : [];

  const table: Record<string, string> = {};
  for (const item of list) {
    if (item.isHoliday !== 'Y') continue;
    const d = String(item.locdate ?? '');
    if (!/^\d{8}$/.test(d)) continue;
    const name = String(item.dateName ?? '').trim() || '공휴일';
    table[`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`] =
      DISPLAY_NAME[name] ?? name;
  }
  return table;
};

/**
 * 한 해 공휴일 — API 결과가 있으면 그것(임시공휴일까지 자동),
 * 실패(null)했거나 아직 그 해 자료가 없으면(빈 표) 코드 날짜표의 그 해 치.
 */
export const yearHolidays = (
  year: string,
  fromApi: HolidayTable | null
): HolidayTable => {
  if (fromApi && Object.keys(fromApi).length > 0) return fromApi;
  return Object.fromEntries(
    Object.entries(HOLIDAYS).filter(([day]) => day.startsWith(`${year}-`))
  );
};
