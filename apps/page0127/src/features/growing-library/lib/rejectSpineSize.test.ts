import { describe, expect, it } from 'vitest';

import { rejectSpineSize } from './rejectSpineSize';

// 내 서재 책장(PublicBookShelf)과 같은 기준: 그림이 실제로 앞표지 모양일 때만 다음 사진으로 넘긴다.
describe('자라는 서재 책등 사진 거르기', () => {
  it('크기를 못 읽으면(디코드 실패) 책등으로 두고 넘기지 않는다', () => {
    expect(rejectSpineSize(null)).toBe(false);
  });
  it('책등 모양이면 그대로 쓴다', () => {
    expect(rejectSpineSize({ width: 80, height: 1200 })).toBe(false);
  });
  it('앞표지가 책등 자리에 들어 있으면 넘긴다', () => {
    expect(rejectSpineSize({ width: 800, height: 1200 })).toBe(true);
  });
});
