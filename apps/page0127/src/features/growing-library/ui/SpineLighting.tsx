import { SPINE_DEPTH } from '@/entities/book/model/spinePresentation';

import type { ShelfSlot } from '../model/shelfLayout';

export const SpineLightingDefs = () => (
  <>
    <linearGradient id='gl-book-top' x1='0' y1='0' x2='0' y2='1'>
      <stop offset='0' stopColor='#21170f' stopOpacity={0.21} />
      <stop offset='.016' stopColor='#21170f' stopOpacity={0} />
    </linearGradient>
    <linearGradient id='gl-book-spine-round' x1='0' y1='0' x2='1' y2='0'>
      <stop offset='0' stopColor='#1e1109' stopOpacity={0.63} />
      <stop offset='.08' stopColor='#2b1b13' stopOpacity={0.13} />
      <stop offset='.17' stopColor='#fff9de' stopOpacity={0.33} />
      <stop offset='.25' stopColor='#fff8e9' stopOpacity={0.13} />
      <stop offset='.39' stopColor='#fff8e9' stopOpacity={0} />
      <stop offset='.64' stopColor='#35241d' stopOpacity={0} />
      <stop offset='.84' stopColor='#35241d' stopOpacity={0.16} />
      <stop offset='1' stopColor='#170d08' stopOpacity={0.68} />
    </linearGradient>
    <linearGradient id='gl-book-spine-foot' x1='0' y1='1' x2='0' y2='0'>
      <stop offset='0' stopColor='#21170f' stopOpacity={0.38} />
      <stop offset='.08' stopColor='#21170f' stopOpacity={0} />
    </linearGradient>
  </>
);

export const SpineLighting = ({
  x,
  y,
  w,
  h,
}: Pick<ShelfSlot, 'x' | 'y' | 'w' | 'h'>) => (
  <g pointerEvents='none' opacity={SPINE_DEPTH}>
    <rect x={x} y={y} width={w} height={h} fill='url(#gl-book-spine-round)' />
    <rect x={x} y={y} width={w} height={h} fill='url(#gl-book-spine-foot)' />
    <rect x={x} y={y} width={w} height={h} fill='url(#gl-book-top)' />
  </g>
);
