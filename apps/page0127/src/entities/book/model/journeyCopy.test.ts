import { describe, expect, it } from 'vitest';

import {
  lifeBookCopy,
  pageLengthCopy,
  readingSpanCopy,
  stackHeightCopy,
} from './journeyCopy';

describe('stackHeightCopy', () => {
  it('169권 → 쌓으면 3.4m', () => {
    expect(stackHeightCopy(169)).toBe('쌓으면 3.4m');
  });
  it('10m 이상은 정수', () => {
    expect(stackHeightCopy(600)).toBe('쌓으면 12m');
  });
  it('25권 미만은 환산하지 않는다(null)', () => {
    expect(stackHeightCopy(24)).toBeNull();
    expect(stackHeightCopy(25)).toBe('쌓으면 0.5m');
  });
});

describe('pageLengthCopy', () => {
  it('50,862쪽 → 이으면 5.7km, 한라산 3배', () => {
    expect(pageLengthCopy(50862)).toBe('이으면 5.7km, 한라산 3배');
  });
  it('100쪽 → 11m (한라산 없음)', () => {
    expect(pageLengthCopy(100)).toBe('이으면 11m');
  });
  it('900쪽 → 101m', () => {
    expect(pageLengthCopy(900)).toBe('이으면 101m');
  });
  it('100쪽 미만은 null', () => {
    expect(pageLengthCopy(99)).toBeNull();
  });
  it('한라산 높이를 넘으면 배수를 붙인다', () => {
    expect(pageLengthCopy(17500)).toBe('이으면 2km, 한라산 1배');
  });
});

describe('lifeBookCopy', () => {
  it('169권 중 17권 → 열 권 중 한 권', () => {
    expect(lifeBookCopy(169, 17)).toBe('열 권 중 한 권');
  });
  it('2~10은 한글 수', () => {
    expect(lifeBookCopy(10, 5)).toBe('두 권 중 한 권');
    expect(lifeBookCopy(30, 10)).toBe('세 권 중 한 권');
  });
  it('11 이상은 숫자', () => {
    expect(lifeBookCopy(120, 10)).toBe('12권 중 한 권');
  });
  it('전부 인생책이면 모두 인생책, 0권이면 null', () => {
    expect(lifeBookCopy(5, 5)).toBe('모두 인생책');
    expect(lifeBookCopy(5, 0)).toBeNull();
    expect(lifeBookCopy(0, 0)).toBeNull();
  });
});

describe('readingSpanCopy', () => {
  it('50,862쪽(848시간=35일) → 1개월 5일', () => {
    expect(readingSpanCopy(50862)).toBe('1개월 5일');
  });
  it('1개월 미만은 일만', () => {
    expect(readingSpanCopy(60 * 24 * 12)).toBe('12일');
  });
  it('딱 떨어지면 단위를 생략', () => {
    expect(readingSpanCopy(60 * 24 * 60)).toBe('2개월');
  });
  it('1년 넘으면 두 단위까지', () => {
    // 400일 = 1년(360) + 40일 → 1년 1개월
    expect(readingSpanCopy(60 * 24 * 400)).toBe('1년 1개월');
  });
  it('하루 미만은 null', () => {
    expect(readingSpanCopy(60 * 23)).toBeNull();
  });
});
