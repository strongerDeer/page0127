import { describe, expect, it } from 'vitest';

import {
  describeLastSeen,
  formatKstDateTime,
  maskEmail,
  providerLabel,
  RECENT_VISIT_DAYS,
  summarizeVisits,
  visitWindowStart,
} from './memberStats';

describe('maskEmail', () => {
  it('앞 3글자와 도메인만 남긴다', () => {
    expect(maskEmail('dreamfulbud@gmail.com')).toBe('dre***@gmail.com');
  });
  it('3글자 이하 아이디는 1글자만 남긴다', () => {
    expect(maskEmail('abc@kakao.com')).toBe('a***@kakao.com');
    expect(maskEmail('a@kakao.com')).toBe('a***@kakao.com');
  });
  it('null 은 null', () => {
    expect(maskEmail(null)).toBeNull();
  });
  it('형식이 깨진 값은 원문을 흘리지 않는다', () => {
    expect(maskEmail('not-an-email')).toBe('***');
    expect(maskEmail('@gmail.com')).toBe('***');
  });
});

describe('summarizeVisits', () => {
  it('행 순서와 무관하게 최근 방문일의 첫 접속 시각을 유지한다', () => {
    const map = summarizeVisits([
      {
        user_id: 'a',
        visit_date: '2026-10-02',
        first_visit_at: '2026-10-02T00:30:00Z',
      },
      {
        user_id: 'a',
        visit_date: '2026-10-03',
        first_visit_at: '2026-10-02T16:30:00Z',
      },
      {
        user_id: 'a',
        visit_date: '2026-09-20',
        first_visit_at: '2026-09-20T03:00:00Z',
      },
      {
        user_id: 'b',
        visit_date: '2026-10-01',
        first_visit_at: '2026-10-01T06:45:00Z',
      },
    ]);
    expect(map.get('a')).toEqual({
      activeDays: 3,
      lastVisit: '2026-10-03',
      firstVisitAt: '2026-10-02T16:30:00Z',
    });
    expect(map.get('b')).toEqual({
      activeDays: 1,
      lastVisit: '2026-10-01',
      firstVisitAt: '2026-10-01T06:45:00Z',
    });
    expect(map.get('c')).toBeUndefined();
  });
});

describe('formatKstDateTime', () => {
  it('UTC 시각을 KST 로 찍는다 (UTC 23:30 → 다음 날 오전 8:30)', () => {
    const s = formatKstDateTime('2026-10-03T23:30:00Z');
    expect(s).toContain('2026. 10. 4.');
    expect(s).toContain('8:30');
  });
});

describe('visitWindowStart', () => {
  it('한국 자정에 오늘을 포함한 최근 7일의 시작일을 갱신한다', () => {
    expect(
      visitWindowStart(new Date('2026-12-11T14:59:59Z'), RECENT_VISIT_DAYS)
    ).toBe('2026-12-05');
    expect(
      visitWindowStart(new Date('2026-12-11T15:00:00Z'), RECENT_VISIT_DAYS)
    ).toBe('2026-12-06');
  });
});

describe('providerLabel', () => {
  it('알려진 값은 한국어로, 모르는 값은 그대로, 없으면 -', () => {
    expect(providerLabel('google')).toBe('구글');
    expect(providerLabel('kakao')).toBe('카카오');
    expect(providerLabel('github')).toBe('github');
    expect(providerLabel(undefined)).toBe('-');
  });
});

describe('describeLastSeen', () => {
  const today = '2026-11-24';
  it('오늘·어제·N일 전은 recent', () => {
    expect(describeLastSeen('2026-11-24', today)).toEqual({
      kind: 'recent',
      relative: '오늘',
      short: '11/24',
      today: true,
    });
    expect(describeLastSeen('2026-11-23', today)).toMatchObject({
      relative: '어제',
      today: false,
    });
    expect(describeLastSeen('2026-11-18', today)).toMatchObject({
      kind: 'recent',
      relative: '6일 전',
    });
  });
  it('7일 이상 지나면 old (날짜만)', () => {
    expect(describeLastSeen('2026-11-17', today)).toEqual({
      kind: 'old',
      short: '11/17',
    });
  });
  it('해가 다르면 연도를 붙인다', () => {
    expect(describeLastSeen('2025-12-30', '2026-01-02')).toMatchObject({
      kind: 'recent',
      relative: '3일 전',
      short: '25.12/30',
    });
  });
  it('없으면 none', () => {
    expect(describeLastSeen(null, today)).toEqual({ kind: 'none' });
  });
});
