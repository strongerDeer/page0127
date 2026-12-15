/** 판형이 알려지지 않은 책과 가린 책의 표준 높이. */
export const DEFAULT_HEIGHT_MM = 210;
export const COVER_WIDTH_MM = 140;
export const COVER_RATIO = COVER_WIDTH_MM / DEFAULT_HEIGHT_MM;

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
