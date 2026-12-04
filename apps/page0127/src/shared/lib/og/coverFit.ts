import { loadImage } from './loadImage';

/**
 * 공유 이미지의 표지 — 원본 비율 그대로 세우기 위한 값. ⚠️ 서버 전용
 *
 * 왜 미리 받나: satori 에 `<img>` 높이만 주면 너비를 원본 비율로 정해 주지만, 표지 주소가 죽어 있으면
 * "Image size cannot be determined" 로 **이미지 전체가 500** 이 된다(2026-12-04 확인).
 * 그래서 표지를 먼저 받아 크기를 읽고, 너비·높이를 둘 다 정해서 넘긴다. 못 받으면 null → 표지 없는 모양.
 * 받은 바이트는 data URI 로 넘겨 satori 가 같은 이미지를 다시 받지 않는다.
 */
export type FittedCoverSource = {
  src: string;
  /** 폭 ÷ 높이 — YES24 표지는 대략 0.57~0.78 (세로/가로 1.28~1.76) */
  ratio: number;
};

export const loadCover = async (
  url: string | null | undefined
): Promise<FittedCoverSource | null> => {
  if (!url) return null;
  const image = await loadImage(url);
  return image ? { src: image.src, ratio: image.width / image.height } : null;
};

/**
 * 높이를 맞추고 너비는 원본 비율로 — 화면 BookCover 의 "높이는 같게, 너비는 원본" 규칙과 같다.
 * 가로로 아주 넓은 판형만 maxWidth 에서 멈추고 그만큼 높이가 줄어든다(잘리지는 않는다).
 */
export const fitCover = (
  ratio: number,
  height: number,
  maxWidth: number
): { width: number; height: number } => {
  const width = height * ratio;
  if (width <= maxWidth) return { width: Math.round(width), height };
  return { width: maxWidth, height: Math.round(maxWidth / ratio) };
};

/**
 * 공통 표지(StageCard Cover)에 넘길 값 — 받으면 원본 비율 표지, 못 받으면 주소 그대로(예전처럼 2:3 칸).
 * 주소 그대로여도 Cover 가 너비·높이를 둘 다 주므로 죽은 주소에서 이미지가 실패하지 않는다.
 */
export const loadCoverSource = async (
  url: string | FittedCoverSource
): Promise<string | FittedCoverSource> =>
  typeof url === 'string' ? ((await loadCover(url)) ?? url) : url;

/** 주소가 없으면 null — 책 한 권 카드용 */
export const loadOptionalCoverSource = async (
  url: string | null | undefined
): Promise<string | FittedCoverSource | null> =>
  url ? loadCoverSource(url) : null;
