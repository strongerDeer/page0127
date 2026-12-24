/** 확인하는 도서관 — 금천구립가산도서관 (정보나루 도서관 코드) */
export const LOAN_LIBRARY = {
  code: '111077',
  name: '가산도서관',
  /**
   * 실시간 상태는 링크로만 보낸다. 사이트 robots.txt 가 수집을 막아서
   * 서버가 대신 읽지 않는다.
   */
  searchUrl:
    'https://geumcheonlib.seoul.kr/geumcheonlib/uce/search/totalList.do?selfId=1097',
} as const;

export type LoanStatus = {
  hasBook: boolean;
  /** 조회일 전날 기준 — 실시간이 아니다 */
  loanAvailable: boolean;
};

const toBoolean = (value: unknown): boolean => {
  if (value === 'Y') return true;
  if (value === 'N') return false;
  throw new Error('정보나루 응답에 Y/N 값이 없습니다');
};

/**
 * bookExist 응답 검사.
 * 키 오류처럼 HTTP 200 으로 오는 실패를 "소장 안 함"으로 오해하지 않게,
 * 모양이 다르면 던진다(던진 결과는 캐시에도 남지 않는다).
 */
export const parseBookExist = (json: unknown): LoanStatus => {
  const result = (
    json as { response?: { result?: Record<string, unknown> } } | null
  )?.response?.result;
  return {
    hasBook: toBoolean(result?.hasBook),
    loanAvailable: toBoolean(result?.loanAvailable),
  };
};

/** 정보나루는 ISBN13 만 받는다 — 직접 등록 책 등은 건너뛴다 */
export const toIsbn13 = (isbn: string | null | undefined): string | null => {
  const digits = isbn?.replace(/[-\s]/g, '') ?? '';
  return /^97[89]\d{10}$/.test(digits) ? digits : null;
};

export const summarizeLoans = <T extends { isbn: string | null }>(
  books: T[],
  results: Record<string, LoanStatus>
) => {
  const available: T[] = [];
  const loaned: T[] = [];
  let missing = 0;
  let unknown = 0;

  for (const book of books) {
    const status = results[toIsbn13(book.isbn) ?? book.isbn ?? ''];
    if (!status) unknown += 1;
    else if (!status.hasBook) missing += 1;
    else (status.loanAvailable ? available : loaned).push(book);
  }
  return { available, loaned, missing, unknown };
};
