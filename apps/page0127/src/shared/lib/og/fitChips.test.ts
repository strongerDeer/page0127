import { describe, expect, it } from 'vitest';

import { fitChips } from './fitChips';

const opts = { maxWidth: 904, fontSize: 30, paddingX: 22, gap: 12 };

describe('fitChips', () => {
  it('들어가는 칩은 글자 그대로 전부', () => {
    expect(fitChips(['에세이', '심리', '관계'], opts)).toEqual([
      '에세이',
      '심리',
      '관계',
    ]);
  });

  it('넘치면 뒤 칩을 빼고 앞 칩은 자르지 않는다', () => {
    const topics = [
      'UX·프로덕트 디자인',
      '프런트엔드 개발 실무',
      '개발자 커리어와 성장',
    ];
    const picked = fitChips(topics, opts);
    expect(picked.length).toBeLessThan(3);
    expect(picked[0]).toBe('UX·프로덕트 디자인');
  });
});
