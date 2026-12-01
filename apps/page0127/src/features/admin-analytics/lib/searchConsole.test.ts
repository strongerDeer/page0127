import { describe, expect, it } from 'vitest';

import { parseDateRange } from '@/shared/lib/admin/dateRange';

import {
  lastDataDate,
  summarizeBlogSearch,
  toSearchDaily,
} from './searchConsole';

const row = (
  keys: string[],
  clicks: number,
  impressions: number,
  position = 1
) => ({ keys, clicks, impressions, ctr: 0, position });

describe('toSearchDaily', () => {
  it('행이 없는 날도 0 으로 깐다', () => {
    const range = parseDateRange(
      { range: 'custom', from: '2026-11-01', to: '2026-11-03' },
      new Date('2026-12-01T00:00:00Z')
    );
    const points = toSearchDaily([row(['2026-11-02'], 3, 40)], range);
    expect(points.map((p) => [p.date, p.clicks, p.impressions])).toEqual([
      ['2026-11-01', 0, 0],
      ['2026-11-02', 3, 40],
      ['2026-11-03', 0, 0],
    ]);
    expect(points[1]?.label).toBe('11/02');
  });
});

describe('lastDataDate', () => {
  it('노출이 있는 가장 늦은 날', () => {
    expect(
      lastDataDate([row(['2026-11-02'], 0, 5), row(['2026-11-04'], 0, 0)])
    ).toBe('2026-11-02');
    expect(lastDataDate([])).toBeNull();
  });
});

describe('summarizeBlogSearch', () => {
  it('같은 글의 여러 주소를 합치고 순위는 노출로 가중한다', () => {
    const map = summarizeBlogSearch(
      [
        row(['https://page0127.com/blog/a'], 2, 100, 3),
        row(['https://page0127.com/blog/a/'], 0, 1, 50),
        row(['https://page0127.com/blog/'], 9, 90, 1),
        row(['https://page0127.com/books/all'], 9, 90, 1),
      ],
      []
    );
    expect([...map.keys()]).toEqual(['a']);
    const a = map.get('a');
    expect(a?.clicks).toBe(2);
    expect(a?.impressions).toBe(101);
    expect(a?.position).toBeCloseTo((3 * 100 + 50) / 101);
    expect(a?.ctr).toBeCloseTo(2 / 101);
  });

  it('대표 검색어는 클릭, 같으면 노출이 많은 것', () => {
    const map = summarizeBlogSearch(
      [row(['https://page0127.com/blog/a'], 1, 30)],
      [
        row(['https://page0127.com/blog/a', '대온실 수리 보고서'], 0, 20),
        row(['https://page0127.com/blog/a', '대온실 줄거리'], 0, 25),
        row(['https://page0127.com/blog/b', '혼모노'], 5, 25),
      ]
    );
    expect(map.get('a')?.topQuery).toBe('대온실 줄거리');
    // 합계 행이 없는 글은 만들지 않는다
    expect(map.has('b')).toBe(false);
  });
});
