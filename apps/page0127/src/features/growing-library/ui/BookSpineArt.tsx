import { useEffect } from 'react';

import { bindingForSlot } from '@/entities/book/model/spinePresentation';
import { isSpineShaped } from '@/entities/book/model/spineShape';
import { useShelfImage } from '@/entities/book/ui/useShelfImage';

import { spineImageSize } from '../lib/spineImageSize';

import type { ShelfSlot } from '../model/shelfLayout';
import type { Binding } from '@/entities/book/model/spinePresentation';

export const BookSpineArt = ({
  src,
  binding: initial,
  pending,
  slot: { x, y, w, h },
  onError,
}: {
  src: string;
  binding?: Binding;
  pending?: boolean;
  slot: Pick<ShelfSlot, 'x' | 'y' | 'w' | 'h'>;
  onError: () => void;
}) => {
  const { ref, result } = useShelfImage<SVGImageElement>(
    'spine',
    pending ? src : null
  );
  const binding =
    initial ??
    (result && typeof result !== 'string'
      ? bindingForSlot(result, w, h)
      : undefined);
  useEffect(() => {
    let active = true;
    void spineImageSize(src).then((size) => {
      if (!active) return;
      if (
        !size ||
        !isSpineShaped({ naturalWidth: size.width, naturalHeight: size.height })
      ) {
        onError();
      }
    });
    return () => {
      active = false;
    };
  }, [src, onError]);

  return (
    <>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={binding?.color ?? '#f6f4ef'}
      />
      {binding?.lower && binding.split && (
        <rect
          x={x}
          y={y + h * binding.split}
          width={w}
          height={h * (1 - binding.split)}
          fill={binding.lower}
        />
      )}
      <image
        ref={ref}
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
