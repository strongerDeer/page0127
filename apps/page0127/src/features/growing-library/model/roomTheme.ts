// 봄 가디건에서 원본 파란 실만 골라 색을 바꾼다.
/**
 * 테마 색 = 원본 파랑(색상 약 215°)에서 얼마나 바꿀지.
 * hue: 색상 회전(도). 215 + hue 가 목표 색상이다 — 레드(≈355°)는 +140, 그린(≈140°)은 −75.
 * saturate: 채도 배율(1 = 그대로, 0 = 무채색). brightness: 밝기 배율. lift: 어두운 색이 새까맣게 뭉개지지 않게 더하는 바닥값.
 * hueRotate 는 밝기를 거의 유지해서 그림의 명암·질감이 남는다.
 */
export type RoomTheme = {
  hue: number;
  saturate: number;
  brightness: number;
  lift?: number;
  maskGain?: number;
};

// 봄옷 기본색. 방의 기본 블루는 유지하면서 가디건의 파란 실만 옅은 연두로 바꾼다.
export const SPRING_OUTFIT_THEME: RoomTheme = {
  maskGain: 4,
  hue: -135,
  saturate: 0.42,
  brightness: 1.12,
  lift: 0.09,
};

export const isOriginalTheme = (theme: RoomTheme): boolean =>
  ((theme.hue % 360) + 360) % 360 === 0 &&
  theme.saturate === 1 &&
  theme.brightness === 1 &&
  !theme.lift;

/** 파란 정도 → 마스크 세기. 클수록 경계가 또렷하고, 문턱이 클수록 옅은 하늘빛 벽은 덜 바뀐다 */
// 직접 선택한 옷은 옅은 파란 실까지 포함한다. 봄 기본색은 기존 마스크를 유지한다.
const BLUENESS_GAIN = 12;
const BLUENESS_THRESHOLD = 0.18;

export const bluenessMatrix = (k = BLUENESS_GAIN): string => {
  return [
    '0 0 0 0 0',
    '0 0 0 0 0',
    '0 0 0 0 0',
    `${-k / 2} ${-k / 2} ${k} 0 ${-BLUENESS_THRESHOLD}`,
  ].join(' ');
};
