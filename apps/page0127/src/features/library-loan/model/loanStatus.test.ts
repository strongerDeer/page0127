import { describe, expect, it } from 'vitest';

import { parseBookExist, summarizeLoans, toIsbn13 } from './loanStatus';

const body = (hasBook: string, loanAvailable: string) => ({
  response: { request: {}, result: { hasBook, loanAvailable } },
});

describe('parseBookExist', () => {
  it('Y/N 을 boolean 으로 바꾼다', () => {
    expect(parseBookExist(body('Y', 'N'))).toEqual({
      hasBook: true,
      loanAvailable: false,
    });
  });

  it('result 가 없거나 값이 Y/N 이 아니면 던진다', () => {
    // 오류 응답(키 오류 등)을 "소장 안 함"으로 보여 주면 안 된다
    for (const bad of [
      null,
      {},
      { response: { error: '인증 오류' } },
      body('', 'Y'),
      body('Y', 'maybe'),
    ]) {
      expect(() => parseBookExist(bad)).toThrow();
    }
  });
});

describe('toIsbn13', () => {
  it('13자리 숫자만 통과시킨다(하이픈·공백 제거)', () => {
    expect(toIsbn13('978-89-364-3412-0')).toBe('9788936434120');
    expect(toIsbn13('K123456789012')).toBeNull();
    expect(toIsbn13('8936434128')).toBeNull();
    expect(toIsbn13(null)).toBeNull();
  });
});

describe('summarizeLoans', () => {
  it('대출 가능·대출 중·미소장·확인 못 함으로 나눈다', () => {
    const books = ['a', 'b', 'c', 'd'].map((isbn) => ({ isbn }));
    const result = summarizeLoans(books, {
      a: { hasBook: true, loanAvailable: true },
      b: { hasBook: true, loanAvailable: false },
      c: { hasBook: false, loanAvailable: false },
    });
    expect(result.available).toEqual([{ isbn: 'a' }]);
    expect(result.loaned).toEqual([{ isbn: 'b' }]);
    expect(result.missing).toBe(1);
    expect(result.unknown).toBe(1);
  });
});
