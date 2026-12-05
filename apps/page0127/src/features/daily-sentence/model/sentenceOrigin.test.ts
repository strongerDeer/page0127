import { describe, expect, it } from 'vitest';

import { getSentenceOrigin, rememberSentenceOrigin } from './sentenceOrigin';

describe('sentenceOrigin', () => {
  it('연 페이지 주소(쿼리 포함)를 기억하고 /sentence 는 건너뛴다', () => {
    rememberSentenceOrigin('/hj', 'year=2026');
    expect(getSentenceOrigin()).toBe('/hj?year=2026');

    rememberSentenceOrigin('/sentence', '');
    expect(getSentenceOrigin()).toBe('/hj?year=2026');

    rememberSentenceOrigin('/', '');
    expect(getSentenceOrigin()).toBe('/');
  });
});
