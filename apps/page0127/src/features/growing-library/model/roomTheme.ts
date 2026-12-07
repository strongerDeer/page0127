/**
 * 방 테마 색 — 방 그림의 파란 부분(바닥, 책장 칸 안쪽, 러그 줄무늬, 조명, 컵, 액자)만 다른 색으로 바꾼다.
 *
 * 테스트 단계(HJ, 2026-12-07): 색마다 그림을 따로 만들지 않고 브라우저에서 SVG 필터로 바꿔 본다.
 * 필터가 하는 일:
 * 1. 픽셀마다 "얼마나 파란가"(B − (R+G)/2)를 재서 마스크를 만든다. 크림색 벽·주황 고양이·초록 화분은 0이라 그대로다.
 * 2. 원본 전체를 색상(hue) 회전 → 채도 → 밝기 순으로 바꾼 사본을 만든다. 블랙은 채도 0 + 어둡게.
 *    세 숫자만으로 색이 정해져서, 프리셋을 늘리거나 슬라이더로 아무 색이나 고를 수 있다.
 * 3. 그 사본을 마스크 모양으로만 잘라 원본 위에 얹는다.
 * 그래서 아바타·책·창밖 풍경처럼 필터를 걸지 않은 층은 바뀌지 않는다.
 */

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
};

export const ORIGINAL_THEME: RoomTheme = { hue: 0, saturate: 1, brightness: 1 };

/** 원본 파랑의 색상(도) — 슬라이더가 "목표 색상"을 고르면 여기서 뺀 만큼 돌린다 */
export const ORIGINAL_HUE = 215;

export const ROOM_THEME_PRESETS: {
  id: string;
  label: string;
  theme: RoomTheme;
}[] = [
  { id: 'blue', label: '블루', theme: ORIGINAL_THEME },
  {
    id: 'navy',
    label: '네이비',
    theme: { hue: 10, saturate: 0.8, brightness: 0.62 },
  },
  {
    id: 'black',
    label: '블랙',
    theme: { hue: 0, saturate: 0, brightness: 0.42, lift: 0.03 },
  },
  {
    id: 'gray',
    label: '그레이',
    theme: { hue: 0, saturate: 0, brightness: 0.85, lift: 0.04 },
  },
  {
    id: 'purple',
    label: '퍼플',
    theme: { hue: 55, saturate: 0.85, brightness: 1 },
  },
  {
    id: 'pink',
    label: '핑크',
    theme: { hue: 115, saturate: 0.7, brightness: 1.2 },
  },
  { id: 'red', label: '레드', theme: { hue: 140, saturate: 1, brightness: 1 } },
  {
    id: 'coral',
    label: '코랄',
    theme: { hue: 160, saturate: 0.85, brightness: 1.2 },
  },
  {
    id: 'yellow',
    label: '옐로',
    theme: { hue: 190, saturate: 1, brightness: 1.35 },
  },
  {
    id: 'green',
    label: '그린',
    theme: { hue: -75, saturate: 1, brightness: 1 },
  },
  {
    id: 'mint',
    label: '민트',
    theme: { hue: -45, saturate: 0.65, brightness: 1.2 },
  },
];

export const isOriginalTheme = (theme: RoomTheme): boolean =>
  ((theme.hue % 360) + 360) % 360 === 0 &&
  theme.saturate === 1 &&
  theme.brightness === 1 &&
  !theme.lift;

/** 파란 정도 → 마스크 세기. 클수록 경계가 또렷하고, 문턱이 클수록 옅은 하늘빛 벽은 덜 바뀐다 */
const BLUENESS_GAIN = 4;
const BLUENESS_THRESHOLD = 0.18;

export const bluenessMatrix = (): string => {
  const k = BLUENESS_GAIN;
  return [
    '0 0 0 0 0',
    '0 0 0 0 0',
    '0 0 0 0 0',
    `${-k / 2} ${-k / 2} ${k} 0 ${-BLUENESS_THRESHOLD}`,
  ].join(' ');
};
