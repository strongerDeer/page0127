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

export const SPINE_DEPTH = 0.8;
