import { describe, expect, it } from 'vitest';

import { pickTopics } from './pickTopics';

describe('pickTopics', () => {
  it('짧은 주제부터 3개까지 고르고 긴 주제는 자르지 않고 뺀다', () => {
    expect(
      pickTopics([
        '따뜻한 여운이 긴 이야기',
        '한국 소설',
        '삶과 죽음에 대한 성찰',
        '에세이',
        '인문',
      ])
    ).toEqual(['#인문', '#에세이', '#한국 소설']);
  });

  it('한 줄 예산을 넘으면 더 담지 않는다', () => {
    const out = pickTopics([
      '열 글자짜리 주제입니다',
      '열 글자짜리 주제예요',
      '열 글자짜리 주제네요',
    ]);
    expect(out.length).toBeLessThan(3);
    expect(out.every((t) => !t.endsWith('…'))).toBe(true);
  });

  it('하나도 못 들어가면 가장 짧은 것을 줄임표로 자른다', () => {
    const [only] = pickTopics([
      '아주아주아주아주아주아주아주아주아주아주아주아주 긴 주제',
    ]);
    expect(only.startsWith('#')).toBe(true);
    expect(only.endsWith('…')).toBe(true);
  });

  it('빈 목록은 빈 배열', () => {
    expect(pickTopics([])).toEqual([]);
  });
});
