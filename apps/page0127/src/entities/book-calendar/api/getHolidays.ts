import { unstable_cache } from 'next/cache';

import {
  type HolidayTable,
  parseRestDeInfo,
  yearHolidays,
} from '../model/holidays';

import 'server-only';

/**
 * 한국천문연구원 특일 정보(공공데이터포털 15012690) — 공휴일 조회(getRestDeInfo).
 * 12/23 HJ: 해마다 날짜를 넣지 않게 API 로 자동. 실패하면 코드 날짜표(model/holidays.ts).
 *
 * 키: DATA_GO_KR_SERVICE_KEY (서버 전용, 공공데이터포털 '일반 인증키(Decoding)').
 * 키가 없으면 API 를 부르지 않고 바로 날짜표 — 로컬·CI 에서도 화면은 그대로 뜬다.
 */
const ENDPOINT =
  'https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo';

/** 사람이 기다리는 화면이라 짧게 — 넘으면 날짜표로 */
const TIMEOUT_MS = 3_000;

const fetchYearFromApi = async (year: string): Promise<HolidayTable> => {
  const key = process.env.DATA_GO_KR_SERVICE_KEY;
  if (!key) throw new Error('DATA_GO_KR_SERVICE_KEY 없음');

  const url = new URL(ENDPOINT);
  url.searchParams.set('serviceKey', key);
  url.searchParams.set('solYear', year);
  url.searchParams.set('numOfRows', '100');
  url.searchParams.set('_type', 'json');

  // AbortController 로 끊는다(shared/config/supabase/timeout.ts 와 같은 이유로 통일)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`특일 정보 API HTTP ${res.status}`);
    // 키가 틀리면 200 + XML 로 오기도 한다 → JSON 이 아니면 parseRestDeInfo 가 던진다
    const text = await res.text();
    let json: unknown = text;
    try {
      json = JSON.parse(text);
    } catch {
      // 그대로 넘겨 던지게 한다
    }
    return parseRestDeInfo(json);
  } finally {
    clearTimeout(timer);
  }
};

/**
 * 해마다 하루 캐시 — 실패는 던져서 캐시에 남기지 않는다(빈 표가 하루 굳지 않게).
 * 반환 모양을 바꾸면 열쇠 버전(v1)을 올릴 것(#638→#648 sitemap 500 교훈).
 */
const cachedYear = unstable_cache(
  fetchYearFromApi,
  ['holidays', 'kasi', 'v1'],
  {
    revalidate: 86_400,
  }
);

/** 화면용 — 그 해 공휴일 표. 어떤 실패에도 던지지 않고 코드 날짜표로 */
export async function getHolidays(year: string): Promise<HolidayTable> {
  if (!process.env.DATA_GO_KR_SERVICE_KEY) return yearHolidays(year, null);
  try {
    return yearHolidays(year, await cachedYear(year));
  } catch (error) {
    console.warn(
      '[book-calendar] 공휴일 API 실패 — 코드 날짜표 사용:',
      error instanceof Error ? error.message : error
    );
    return yearHolidays(year, null);
  }
}
