import { describe, expect, it } from 'vitest';

import { toShortAuthor } from './authorLine';

describe('toShortAuthor', () => {
  it('한 명은 그대로', () => {
    expect(toShortAuthor('고명환 저')).toBe('고명환 저');
    expect(toShortAuthor('한강')).toBe('한강');
  });

  it('두 명은 쉼표 뒤를 띄운다', () => {
    expect(toShortAuthor('김상기,배문교 공저')).toBe('김상기, 배문교 공저');
  });

  it('세 명부터는 "외 N명"', () => {
    expect(
      toShortAuthor('김상기,배문교,이동현,이상아,이수형,차지현,황성재 공저')
    ).toBe('김상기 외 6명');
  });

  it('옮긴이는 뗀다', () => {
    expect(toShortAuthor('생텍쥐페리 저/황현산 역')).toBe('생텍쥐페리 저');
  });
});
