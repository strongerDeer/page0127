import { useEffect } from 'react';

import { isSpineShaped } from '@/entities/book/model/spineShape';

import { spineImageSize } from '../lib/spineImageSize';

import type { ShelfSlot } from '../model/shelfLayout';

export const BookSpineArt = ({
  src,
  slot: { x, y, w, h },
  onError,
}: {
  src: string;
  slot: Pick<ShelfSlot, 'x' | 'y' | 'w' | 'h'>;
  onError: () => void;
}) => {
  useEffect(() => {
    let active = true;
    void spineImageSize(src).then((size) => {
      if (!active) return;
      if (!size || !isSpineShaped({ naturalWidth: size.width, naturalHeight: size.height })) {
        onError();
      }
    });
    return () => {
      active = false;
    };
  }, [src, onError]);

  return (
    <>
      <rect x={x} y={y} width={w} height={h} fill='#f6f4ef' />
      <image
        data-book-spine-art=''
        href={src}
        x={x}
        y={y}
        width={w}
        height={h}
        preserveAspectRatio='xMidYMax meet'
        onError={onError}
      />
    </>
  );
};
