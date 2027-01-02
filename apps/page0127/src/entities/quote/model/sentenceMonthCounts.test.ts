import { describe, expect, it } from 'vitest';

import { countSentencesByMonth } from './sentenceMonthCounts';

describe('countSentencesByMonth', () => {
  it('같은 달에 담은 문장도 저장 건수만 센다', () => {
    expect(
      countSentencesByMonth(
        ['2026-11-03T01:00:00Z', '2026-10-20T05:00:00Z'],
        ['2026-11-03', '2026-11-04']
      )
    ).toEqual({
      '2026-11': { saved: 1, drawn: 2 },
      '2026-10': { saved: 1, drawn: 0 },
    });
    expect(countSentencesByMonth([])).toEqual({});
  });

  it('적은 시각은 한국 시간 기준 달로 센다 — UTC 10/31 15시는 한국 11/1', () => {
    expect(countSentencesByMonth(['2026-10-31T15:30:00Z'])).toEqual({
      '2026-11': { saved: 1, drawn: 0 },
    });
  });
});
