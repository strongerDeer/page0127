import { describe, expect, it } from 'vitest';

import { normalizeCompatibilityWording } from './normalizeCompatibilityWording';

describe('normalizeCompatibilityWording', () => {
  it('저장된 결과의 기능명과 조사를 함께 바꾼다', () => {
    expect(
      normalizeCompatibilityWording(
        '두 사람의 독서 케미가 좋아요. 케미를 살펴봤어요.'
      )
    ).toBe('두 사람의 독서 궁합이 좋아요. 궁합을 살펴봤어요.');
  });

  it('서술형 어미는 맞춰 바꾸고 더 긴 단어는 그대로 둔다', () => {
    expect(
      normalizeCompatibilityWording(
        '책 속 케미예요. 케미도 좋아요. 케미컬과 북케미'
      )
    ).toBe('책 속 궁합이에요. 궁합도 좋아요. 케미컬과 북케미');
  });
});
