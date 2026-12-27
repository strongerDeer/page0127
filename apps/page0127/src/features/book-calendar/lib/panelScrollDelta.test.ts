import { describe, expect, it } from 'vitest';

import { panelScrollDelta } from './panelScrollDelta';

describe('panelScrollDelta — 날짜를 누른 뒤 목록 처음으로 올릴 거리', () => {
  it('목록 처음이 머리글 위로 지나갔으면 그만큼 위로 올린다', () => {
    expect(panelScrollDelta(-489)).toBe(-570);
  });

  it('머리글 뒤에 살짝 가려져도 올린다', () => {
    expect(panelScrollDelta(16)).toBe(-65);
  });

  it('목록 처음이 보이면 그대로 둔다(붙어 있는 목록·폰 포함)', () => {
    expect(panelScrollDelta(81)).toBe(0);
    expect(panelScrollDelta(420)).toBe(0);
  });

  it('소수점 위치는 무시해 1px 미만으로 움찔거리지 않는다', () => {
    expect(panelScrollDelta(80.6)).toBe(0);
  });
});
