import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { formatRunPeriod, TasteHistoryTrail } from './TasteHistoryTrail';

// 최신순 — 한 우물 ×2(7월) → 내일의 나 ×1(10월)
const HISTORY = [
  {
    id: 'c',
    personality_type: '내일의 나를 준비하는 사람',
    created_at: '2026-10-20T00:00:00Z',
  },
  {
    id: 'b',
    personality_type: '한 우물을 깊이 파는 사람',
    created_at: '2026-07-20T00:00:00Z',
  },
  {
    id: 'a',
    personality_type: '한 우물을 깊이 파는 사람',
    created_at: '2026-07-10T00:00:00Z',
  },
];

describe('TasteHistoryTrail', () => {
  it('같은 성향은 한 뱃지 + ×N, 보고 있는 회차의 묶음에 aria-current', () => {
    const html = renderToStaticMarkup(
      <TasteHistoryTrail history={HISTORY} currentId='a' />
    );
    expect(html).toContain('×2');
    // 'a' 는 첫 묶음(최신 회차 b 로 링크)에 속한다
    expect(html).toMatch(
      /aria-current="page"[^>]*href="\/dashboard\/taste-analysis\/b"/
    );
  });

  it('분석 기록은 회차마다 한 줄 — 묶인 앞 회차에도 들어갈 수 있다', () => {
    const html = renderToStaticMarkup(
      <TasteHistoryTrail history={HISTORY} currentId='c' />
    );
    expect(html).toContain('분석 기록 3회 보기');
    expect(html).toContain('href="/dashboard/taste-analysis/a"');
    expect(html).toContain('7월 10일');
    // 기본은 접혀 있다
    expect(html).not.toMatch(/<details[^>]*open/);
  });

  it('성향이 한 가지뿐이면 뱃지 없이 기록만', () => {
    const html = renderToStaticMarkup(
      <TasteHistoryTrail history={HISTORY.slice(1)} currentId='a' />
    );
    expect(html).not.toContain('취향의 변화');
    expect(html).toContain('분석 기록 2회 보기');
  });

  it('회차가 하나면 그리지 않는다', () => {
    expect(
      renderToStaticMarkup(
        <TasteHistoryTrail history={HISTORY.slice(2)} currentId='a' />
      )
    ).toBe('');
  });
});

describe('formatRunPeriod', () => {
  it('한 달 안이면 그 달 하나', () => {
    expect(
      formatRunPeriod('2026-07-03T00:00:00Z', '2026-07-30T00:00:00Z')
    ).toBe('7월');
  });

  it('달이 다르면 기간', () => {
    expect(
      formatRunPeriod('2026-07-03T00:00:00Z', '2026-11-28T00:00:00Z')
    ).toBe('7월~11월');
  });

  it('해를 넘기면 연도까지', () => {
    expect(
      formatRunPeriod('2025-12-10T00:00:00Z', '2026-01-05T00:00:00Z')
    ).toBe('2025년 12월~2026년 1월');
  });

  it('한국 시간 기준 — UTC 6/30 16시는 7월 1일', () => {
    expect(
      formatRunPeriod('2026-06-30T16:00:00Z', '2026-07-02T00:00:00Z')
    ).toBe('7월');
  });
});
