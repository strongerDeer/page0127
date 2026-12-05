import { describe, expect, it } from 'vitest';

import { myQuoteNote } from './myQuoteNote';

describe('myQuoteNote', () => {
  it('같은 해면 월·일과 며칠 전', () => {
    expect(myQuoteNote('2026-10-12T03:00:00Z', '2026-12-05')).toBe(
      '10월 12일에 적어 둔 문장이에요 · 54일 전'
    );
  });

  it('한국 시간으로 날짜를 뗀다 — UTC 15시 이후는 다음 날', () => {
    expect(myQuoteNote('2026-10-11T15:30:00Z', '2026-12-05')).toBe(
      '10월 12일에 적어 둔 문장이에요 · 54일 전'
    );
  });

  it('해가 다르면 연도까지', () => {
    expect(myQuoteNote('2026-11-20T00:00:00Z', '2027-01-03')).toBe(
      '2026년 11월 20일에 적어 둔 문장이에요 · 44일 전'
    );
  });
});
