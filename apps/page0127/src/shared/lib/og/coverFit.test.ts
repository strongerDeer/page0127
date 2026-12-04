import { describe, expect, it } from 'vitest';

import { fitCover } from './coverFit';

describe('fitCover', () => {
  it('높이를 지키고 너비는 원본 비율로', () => {
    expect(fitCover(2 / 3, 150, 200)).toEqual({ width: 100, height: 150 });
    expect(fitCover(0.6, 150, 200)).toEqual({ width: 90, height: 150 });
  });

  it('너무 넓은 판형은 최대 너비에서 멈추고 높이를 줄인다', () => {
    expect(fitCover(1.25, 160, 120)).toEqual({ width: 120, height: 96 });
  });
});
