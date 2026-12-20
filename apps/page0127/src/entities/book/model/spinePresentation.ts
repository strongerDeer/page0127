import type { CSSProperties } from 'react';
/** 사진에서 얻은 정보만 캐시한다. 배치 두께와 표시 높이는 책장마다 다시 계산한다. */
export type Binding = { color: string; lower?: string; split?: number };
export type SpineProfile = { aspect: number; top?: string; sides?: Binding };

export const spinePresentation = (
  profile: SpineProfile | undefined,
  height: number,
  thickness: number
): { width: number; binding?: Binding } => {
  if (!profile) return { width: thickness };
  const width = height * profile.aspect;
  const ratio = thickness / width;
  // 너무 넓은 여백·큰 축소·반올림 수준의 차이는 보정하지 않는다.
  if (ratio >= 1.03 && ratio <= 2 && profile.sides)
    return { width: thickness, binding: profile.sides };
  if (ratio >= 0.8 && ratio <= 0.97 && profile.top)
    return { width: thickness, binding: { color: profile.top } };
  return { width };
};

export function bindingBackground({ color, lower, split }: Binding) {
  if (!lower || !split) return color;
  const boundary = split * 100;
  return `linear-gradient(${color} ${boundary}%, ${lower} ${boundary}%)`;
}

/** 분석이 늦을 땐 칸을 바꾸지 않고 남는 방향의 배경만 채운다. */
export function bindingForSlot(
  profile: SpineProfile,
  width: number,
  height: number
): Binding | undefined {
  const ratio = width / (height * profile.aspect);
  if (ratio < 1 && profile.top) return { color: profile.top };
  return ratio > 1 ? profile.sides : undefined;
}

export const DEFAULT_SPINE_COLOR = '#303c4e';
export const SPINE_DEPTH = 0.8;

/** 같은 색상에서 흰색과 검은색 중 대비가 높은 쪽을 선택한다. */
export function spineInk(surface: string) {
  if (!/^#[\da-f]{6}$/i.test(surface)) return '#1f282c';
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(surface.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
}
export function titleSpineStyle(surface?: string): CSSProperties | undefined {
  if (!surface) return;
  const ink = spineInk(surface);
  return {
    '--book-jacket-surface': surface,
    '--book-jacket-ink': ink,
    '--book-jacket-rule': ink + '66',
  } as CSSProperties;
}

/** 한두 자리 숫자는 한 칸에 가로로, 긴 숫자는 위에서 아래로 읽는다. */
export const titleCells = (title: string) =>
  title
    .split(/([0-9]+)/)
    .flatMap((part, i) =>
      i % 2 && part.length === 2 ? [part] : Array.from(part)
    );
