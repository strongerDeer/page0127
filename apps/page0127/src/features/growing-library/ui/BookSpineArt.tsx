import { useEffect, useRef } from 'react';

import { isSpineShaped } from '@/entities/book/model/spineShape';

import { paintSpineEdges, spineImageSize } from '../lib/bookSpineEdges';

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
  const art = useRef<SVGImageElement>(null);

  useEffect(() => {
    const image = art.current;
    const edges = image?.previousElementSibling;
    let active = true;
    void spineImageSize(src).then((size) => {
      if (!active || !image) return;
      if (!size || !isSpineShaped({ naturalWidth: size.width, naturalHeight: size.height })) {
        onError();
        return;
      }
      paintSpineEdges(image, size);
    });
    return () => {
      active = false;
      edges?.replaceChildren();
      edges?.removeAttribute('data-spine-edges-ready');
    };
  }, [src, x, y, w, h, onError]);

  return (
    <>
      <g data-spine-edges='' pointerEvents='none' />
      <image
        ref={art}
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
