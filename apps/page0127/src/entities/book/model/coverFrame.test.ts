import { expect, it } from 'vitest';

import { coverFrame } from './coverFrame';
it('표지 원본과 판형이 달라도 음영은 실제 표지 윗선에서 시작하고 바닥에 닿는다', () => {
  const f = coverFrame(169, 216, 178 / 220);
  expect(f.top).toBeCloseTo(7.1236);
  expect(f.top + f.height).toBeCloseTo(216);
  expect(f.width / f.height).toBeCloseTo(178 / 220);
  expect(coverFrame(180, 200, 0.7)).toEqual({
    left: 20,
    top: 0,
    width: 140,
    height: 200,
  });
});
