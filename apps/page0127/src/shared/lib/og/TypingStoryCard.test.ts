import { describe, expect, it } from 'vitest';

import { formatTypingDuration, toExcerptLines } from './TypingStoryCard';

describe('formatTypingDuration (필사 결과 카드 시간)', () => {
  it('1분이 안 되면 초만', () => {
    expect(formatTypingDuration(42)).toBe('42초');
  });

  it('분과 초', () => {
    expect(formatTypingDuration(151)).toBe('2분 31초');
  });

  it('딱 떨어지면 분만', () => {
    expect(formatTypingDuration(120)).toBe('2분');
  });
});

describe('toExcerptLines (원문 발췌)', () => {
  it('긴 쪽은 4줄에서 말줄임한다', () => {
    const lines = toExcerptLines('어린 왕자는 '.repeat(60));
    expect(lines).toHaveLength(4);
    expect(lines.at(-1)?.endsWith('…')).toBe(true);
  });

  it('쪽 안 줄바꿈은 이어 붙인다', () => {
    expect(toExcerptLines('첫 줄\n둘째 줄')).toEqual(['첫 줄 둘째 줄']);
  });
});
