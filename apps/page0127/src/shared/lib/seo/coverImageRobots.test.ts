import { describe, expect, it } from 'vitest';

import { coverPageRobots } from './coverImageRobots';

describe('coverPageRobots', () => {
  it('기본은 색인·링크 따라가기는 그대로, 그림만 이미지 색인에서 뺀다', () => {
    expect(coverPageRobots()).toEqual({
      index: true,
      follow: true,
      noimageindex: true,
    });
  });

  it('noindex 페이지에서도 noimageindex 를 잃지 않는다 (얕은 병합으로 덮어쓰이는 자리)', () => {
    expect(coverPageRobots({ index: false, follow: false })).toEqual({
      index: false,
      follow: false,
      noimageindex: true,
    });
  });
});
