/**
 * 방 테마 색 — 방 그림의 파란 부분(바닥, 책장 칸 안쪽, 러그 줄무늬, 조명, 컵, 액자)만 다른 색으로 바꾼다.
 *
 * 테스트 단계(HJ, 2026-12-07): 색마다 그림을 따로 만들지 않고 브라우저에서 SVG 필터로 바꿔 본다.
 * 필터가 하는 일:
 * 1. 픽셀마다 "얼마나 파란가"(B − (R+G)/2)를 재서 마스크를 만든다. 크림색 벽·주황 고양이·초록 화분은 0이라 그대로다.
 * 2. 원본 전체의 색상(hue)을 돌리거나(레드·그린) 무채색으로 어둡게(블랙) 바꾼 사본을 만든다.
 * 3. 그 사본을 마스크 모양으로만 잘라 원본 위에 얹는다.
 * 그래서 아바타·책·창밖 풍경처럼 필터를 걸지 않은 층은 바뀌지 않는다.
 */

export type RoomTheme = 'blue' | 'black' | 'red' | 'green';

export const ROOM_THEMES: { value: RoomTheme; label: string }[] = [
  { value: 'blue', label: '블루' },
  { value: 'black', label: '블랙' },
  { value: 'red', label: '레드' },
  { value: 'green', label: '그린' },
];

/** 원본이 블루라 블루는 필터가 없다 */
export const themeFilterId = (theme: RoomTheme): string | undefined =>
  theme === 'blue' ? undefined : `gl-theme-${theme}`;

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

/** 블랙: 밝기만 남기고(무채색) 어둡게 — 회색으로 뜨지 않게 0.42 배 */
const BLACK_LEVEL = 0.42;
const luminanceRow = (scale: number, lift: number) =>
  `${0.2126 * scale} ${0.7152 * scale} ${0.0722 * scale} 0 ${lift}`;

export type ThemeRecolor =
  { type: 'hueRotate'; values: string } | { type: 'matrix'; values: string };

/**
 * 파란색(색상 약 215°)을 목표 색으로 옮기는 변환.
 * 레드는 +140°(≈355°), 그린은 −75°(≈140°) 돌린다. hueRotate 는 밝기를 거의 유지해서 그림의 명암·질감이 남는다.
 */
export const THEME_RECOLOR: Record<Exclude<RoomTheme, 'blue'>, ThemeRecolor> = {
  red: { type: 'hueRotate', values: '140' },
  green: { type: 'hueRotate', values: '-75' },
  black: {
    type: 'matrix',
    values: [
      luminanceRow(BLACK_LEVEL, 0.03),
      luminanceRow(BLACK_LEVEL, 0.03),
      luminanceRow(BLACK_LEVEL, 0.035),
      '0 0 0 1 0',
    ].join(' '),
  },
};
