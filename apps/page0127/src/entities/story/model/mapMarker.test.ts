import { describe, expect, it } from 'vitest';

import { hasMapMarker, isMapMarkerText } from './mapMarker';

describe('인물관계도 자리 표시', () => {
  it('한 줄에 혼자 있을 때만 표시로 본다', () => {
    expect(hasMapMarker('첫 문단\n\n[[인물관계도]]\n\n둘째 문단')).toBe(true);
    expect(hasMapMarker('  [[인물관계도]]  ')).toBe(true);
    expect(hasMapMarker('여기 [[인물관계도]] 있어요')).toBe(false);
    expect(hasMapMarker('표시 없는 글')).toBe(false);
  });

  it('코드 블록 안의 표시는 건너뛴다', () => {
    expect(hasMapMarker('```\n[[인물관계도]]\n```')).toBe(false);
    expect(hasMapMarker('~~~md\n[[인물관계도]]\n~~~\n\n[[인물관계도]]')).toBe(
      true
    );
  });

  it('문단 글자 비교는 앞뒤 공백을 무시한다', () => {
    expect(isMapMarkerText(' [[인물관계도]]\n')).toBe(true);
    expect(isMapMarkerText('[[인물관계도]].')).toBe(false);
  });
});
