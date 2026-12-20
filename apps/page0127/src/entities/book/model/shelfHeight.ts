/** 판형이 알려지지 않은 책과 가린 책의 표준 높이. */
export const DEFAULT_HEIGHT_MM = 210;
export const COVER_WIDTH_MM = 140;
export const COVER_RATIO = COVER_WIDTH_MM / DEFAULT_HEIGHT_MM;

// 동률일 때는 큰 쪽을 택해 서재 정렬 순서가 바뀌어도 같은 결과를 낸다.
export const mostFrequentSize = (
  sizes: readonly (number | null | undefined)[]
) => {
  const counts = new Map<number, number>();
  let best: number | null = null;
  let maxCount = 0;
  for (const size of sizes) {
    if (!size || !Number.isFinite(size) || size <= 0) continue;
    const count = (counts.get(size) ?? 0) + 1;
    counts.set(size, count);
    if (count > maxCount || (count === maxCount && size > (best ?? 0))) {
      best = size;
      maxCount = count;
    }
  }
  return best;
};

/** 시리즈를 함께 표시할 때만 대표 높이를 쓰고 권별 원본 값은 유지한다. */
export const displayHeightMm = (size?: {
  height_mm: number | null;
  width_mm: number | null;
  seriesHeight?: number;
}) => size?.seriesHeight ?? shelfHeightMm(size);

/** 카탈로그에서 확인한 높이가 우선이다. 가로만 알면 단행본 비율을 쓴다. */
export const shelfHeightMm = (size?: {
  height_mm: number | null;
  width_mm: number | null;
}) => {
  const height = size?.height_mm;
  if (height && Number.isFinite(height) && height > 0) return height;
  const width = size?.width_mm;
  return width && Number.isFinite(width) && width > 0
    ? width / COVER_RATIO
    : DEFAULT_HEIGHT_MM;
};
