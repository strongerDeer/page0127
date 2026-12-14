import { expect, it } from 'vitest';

import { needsSecondTitleLine } from './needsSecondTitleLine';

it('긴 제목의 글꼴이 늦게 도착해도 두 줄 공간을 확보한다', () => {
  expect(
    needsSecondTitleLine(
      '대온실 수리 보고서 인물관계도·등장인물 정리, 창경궁 대온실 이야기'
    )
  ).toBe(true);
  expect(needsSecondTitleLine('대온실 수리 보고서')).toBe(false);
  expect(needsSecondTitleLine('The Little Prince and his rose')).toBe(false);
});
