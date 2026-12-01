import { describe, expect, it } from 'vitest';

import {
  compareCompleted,
  formatCompletedWhen,
  getCompletedPrecision,
  getCompletedYear,
  isValidCompletedYear,
} from './completedWhen';

const dated = { completed_date: '2024-03-01', completed_year: null };
const yearOnly = { completed_date: null, completed_year: 2015 };
const unknown = { completed_date: null, completed_year: null };

describe('completedWhen', () => {
  it('정밀도를 날짜 → 연도 → 모름 순으로 판정한다', () => {
    expect(getCompletedPrecision(dated)).toBe('date');
    expect(getCompletedPrecision(yearOnly)).toBe('year');
    expect(getCompletedPrecision(unknown)).toBe('unknown');
  });

  it('완독 연도는 날짜에서 먼저, 없으면 연도 컬럼에서 읽는다', () => {
    expect(getCompletedYear(dated)).toBe(2024);
    expect(getCompletedYear(yearOnly)).toBe(2015);
    expect(getCompletedYear(unknown)).toBeNull();
  });

  it('표시 문자열', () => {
    expect(formatCompletedWhen(dated)).toBe('2024-03-01');
    expect(formatCompletedWhen(yearOnly)).toBe('2015년');
    expect(formatCompletedWhen(unknown)).toBeNull();
  });

  it('연도는 1900년부터 올해까지만 받는다', () => {
    expect(isValidCompletedYear(2015, 2026)).toBe(true);
    expect(isValidCompletedYear(2026, 2026)).toBe(true);
    expect(isValidCompletedYear(2027, 2026)).toBe(false);
    expect(isValidCompletedYear(1899, 2026)).toBe(false);
    expect(isValidCompletedYear(2015.5, 2026)).toBe(false);
  });
});

describe('compareCompleted', () => {
  const book = (
    id: string,
    completed_date: string | null,
    completed_year: number | null,
    created_at = '2026-01-01T00:00:00Z'
  ) => ({ id, completed_date, completed_year, created_at });

  const books = [
    // 날짜 없이 가장 최근에 등록 — 예전엔 최신순 맨 앞에 섰다
    book('unknown-new', null, null, '2026-12-01T00:00:00Z'),
    book('d-2024-03', '2024-03-01', null),
    book('y-2024', null, 2024),
    book('d-2025-01', '2025-01-10', null),
    book('unknown-old', null, null, '2025-06-01T00:00:00Z'),
    book('y-2015', null, 2015),
  ];
  const ids = (order: 'asc' | 'desc') =>
    [...books].sort((a, b) => compareCompleted(a, b, order)).map((b) => b.id);

  it('최신순: 날짜 → 그 해 연도만 → 모름(맨 뒤, 최근 등록 먼저)', () => {
    expect(ids('desc')).toEqual([
      'd-2025-01',
      'd-2024-03',
      'y-2024',
      'y-2015',
      'unknown-new',
      'unknown-old',
    ]);
  });

  it('오래된순은 최신순을 정확히 뒤집는다 — 모르는 책이 맨 앞(ASC NULLS FIRST)', () => {
    expect(ids('asc')).toEqual([...ids('desc')].reverse());
    expect(ids('asc').slice(0, 2)).toEqual(['unknown-old', 'unknown-new']);
  });
});
