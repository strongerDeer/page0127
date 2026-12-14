import { isPreOptimizedImageSrc } from './imageOptimization';
import {
  parseYes24CoverItemId,
  toYes24CoverBase,
  yes24CoverLoader,
  yes24LargeCoverLoader,
  yes24SmallCoverLoader,
} from './yes24CoverLoader';

import type { ImageProps } from 'next/image';

const YES24_LOADERS = {
  small: yes24SmallCoverLoader,
  default: yes24CoverLoader,
  large: yes24LargeCoverLoader,
} as const;

/**
 * 주소에 맞는 최적화 경로를 고른다.
 *
 * - YES24 앞표지 → 크기별 사본을 고르는 loader(큰 자리만 XL, 작은 자리는 M 고정).
 *   크기를 뗀 주소를 넘기는 이유는 `toYes24CoverBase` 주석 참고.
 * - 이미 완성된 원격 이미지(Storage 사본 등) → Vercel 변환을 태우지 않는다(unoptimized).
 * - 그 밖(로컬 정적 이미지) → 기본 최적화.
 */
export const toCoverImageProps = (
  src: string,
  size: 'small' | 'default' | 'large'
): Pick<ImageProps, 'src' | 'loader' | 'unoptimized'> => {
  const yes24ItemId = parseYes24CoverItemId(src);
  if (yes24ItemId) {
    return {
      src: toYes24CoverBase(yes24ItemId),
      loader: YES24_LOADERS[size],
    };
  }
  return { src, unoptimized: isPreOptimizedImageSrc(src) };
};
