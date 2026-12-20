/** 선반의 예약 칸 안에서 실제 인쇄면과 그림자를 같은 사각형에 맞춘다. */
export function coverFrame(w: number, h: number, aspect?: number) {
  const scale = aspect && aspect > 0 ? aspect : w / h;
  const width = Math.min(w, h * scale);
  const height = Math.min(h, w / scale);
  return { left: (w - width) / 2, top: h - height, width, height };
}

// 125px 폭에서 좌우 약 1px. 인쇄 테두리만 가리고 비율은 보존한다.
export const COVER_BLEED = 1.016;
