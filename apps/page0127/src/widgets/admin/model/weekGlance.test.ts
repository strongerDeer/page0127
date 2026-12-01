import { describe, expect, it } from 'vitest';

import { glanceDelta, glanceRanges, glanceRateDelta } from './weekGlance';

describe('glanceRanges', () => {
  // 2026-12-01 10:00 KST (월요일 아침에도 칸이 차야 한다)
  const now = new Date('2026-12-01T01:00:00Z');

  it('어제까지 7일과 그 앞 7일', () => {
    const r = glanceRanges(now);
    expect([r.current.from, r.current.to]).toEqual([
      '2026-11-24',
      '2026-11-30',
    ]);
    expect([r.previous.from, r.previous.to]).toEqual([
      '2026-11-17',
      '2026-11-23',
    ]);
    expect(r.current.includesToday).toBe(false);
  });

  it('검색은 3일 앞당긴다', () => {
    const r = glanceRanges(now);
    expect([r.searchCurrent.from, r.searchCurrent.to]).toEqual([
      '2026-11-21',
      '2026-11-27',
    ]);
    expect(r.searchPrevious.to).toBe('2026-11-20');
  });
});

describe('glanceDelta', () => {
  it('앞이 10 이상이면 %', () => {
    expect(glanceDelta(12, 10)).toEqual({ text: '+20%', direction: 'up' });
    expect(glanceDelta(9, 10)).toEqual({ text: '−10%', direction: 'down' });
  });
  it('작은 숫자는 차이로', () => {
    expect(glanceDelta(4, 2)).toEqual({ text: '+2', direction: 'up' });
    expect(glanceDelta(0, 0)).toEqual({ text: '±0', direction: 'flat' });
  });
});

describe('glanceRateDelta', () => {
  it('%p', () => {
    expect(glanceRateDelta(0.5, 0.3)?.text).toBe('+20%p');
    expect(glanceRateDelta(null, 0.3)).toBeNull();
  });
});
