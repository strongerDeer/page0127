import { unstable_cache } from 'next/cache';

import {
  LOAN_LIBRARY,
  type LoanStatus,
  parseBookExist,
} from '../model/loanStatus';

import 'server-only';

/**
 * 도서관 정보나루 bookExist — 한 도서관의 소장·대출 가능 여부.
 * 키: DATA4LIBRARY_AUTH_KEY (서버 전용).
 * 키가 주소에 들어가므로 요청 URL 은 로그·오류 메시지에 남기지 않는다.
 */
const ENDPOINT = 'https://data4library.kr/api/bookExist';
const TIMEOUT_MS = 3_000;

const fetchBookExist = async (
  isbn13: string,
  libCode: string,
  // 캐시 열쇠에만 쓴다 — 아래 설명 참고
  _day: string
): Promise<LoanStatus> => {
  const url = new URL(ENDPOINT);
  url.searchParams.set('authKey', process.env.DATA4LIBRARY_AUTH_KEY ?? '');
  url.searchParams.set('libCode', libCode);
  url.searchParams.set('isbn13', isbn13);
  url.searchParams.set('format', 'json');

  const res = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`정보나루 HTTP ${res.status}`);
  return parseBookExist(await res.json());
};

const cachedBookExist = unstable_cache(
  fetchBookExist,
  ['data4library', 'bookExist', 'v1'],
  { revalidate: 86_400 }
);

/**
 * 결과는 "전날 기준"이라 날짜가 바뀌면 새로 물어야 한다.
 * 24시간 캐시만 쓰면 밤에 받은 값이 다음 날 밤까지 남아서,
 * 서울 날짜를 캐시 열쇠에 넣는다.
 */
export const checkBook = (isbn13: string) =>
  cachedBookExist(
    isbn13,
    LOAN_LIBRARY.code,
    new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' })
  );
