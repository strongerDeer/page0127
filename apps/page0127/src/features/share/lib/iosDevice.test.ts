import { describe, expect, it } from 'vitest';

import { isIosDevice } from './iosDevice';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

describe('isIosDevice (이미지 저장을 공유 시트로 보낼 기기)', () => {
  it('아이폰', () => {
    expect(isIosDevice(IPHONE, 5)).toBe(true);
  });

  it('아이패드는 맥 UA + 터치로 가른다', () => {
    expect(isIosDevice(MAC, 5)).toBe(true);
  });

  it('맥(터치 없음)은 다운로드', () => {
    expect(isIosDevice(MAC, 0)).toBe(false);
  });

  it('안드로이드는 다운로드 — 갤러리에 바로 보인다', () => {
    expect(isIosDevice(ANDROID, 5)).toBe(false);
  });
});
