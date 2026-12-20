import { useState } from 'react';

import { PRIVATE_BOOK_TITLE } from '@/entities/book';

import { BookSpineArt } from './BookSpineArt';

import type { shelfBookArt } from '../model/shelfBookArt';
import type { ShelfSlot } from '../model/shelfLayout';
const CARD_FONT =
  "Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
export const BookArt = ({
  slot,
  sources,
  onShelf = false,
}: {
  slot: ShelfSlot;
  sources: ReturnType<typeof shelfBookArt>;
  onShelf?: boolean;
}) => {
  const [attempt, setAttempt] = useState(0);
  const art = sources[attempt];
  if (!art) {
    const { book, x, y, w, h } = slot;
    if (book.title === PRIVATE_BOOK_TITLE) return null;
    const spine = book.kind === 'spine';
    const size = spine ? Math.min(w * 0.44, 2.7) : Math.min(w * 0.18, 4.2);
    const limit = Math.max(1, Math.floor((spine ? h * 0.76 : w - 3) / size));
    const chars = Array.from(book.title);
    const title =
      chars.length > limit
        ? `${chars.slice(0, limit - 1).join('')}…`
        : book.title;
    const cx = x + w / 2;
    const cy = y + h / 2;
    return (
      <>
        {!spine && (
          <rect x={x} y={y} width={w} height={h} rx={0.5} fill={book.color} />
        )}
        <text
          x={cx}
          y={cy}
          dominantBaseline='central'
          textAnchor='middle'
          fontFamily={CARD_FONT}
          fontSize={size}
          fontWeight={spine ? 500 : undefined}
          transform={spine ? `rotate(90 ${cx} ${cy})` : undefined}
          fill='#1f282c'
          pointerEvents='none'
        >
          {title}
        </text>
      </>
    );
  }
  if (art.kind === 'spine') {
    return (
      <BookSpineArt
        binding={attempt === 0 ? slot.book.binding : undefined}
        key={art.src}
        src={art.src}
        slot={slot}
        onError={() => setAttempt(attempt + 1)}
      />
    );
  }
  return (
    <image
      key={art.src}
      href={art.src}
      x={slot.x}
      y={slot.y}
      width={slot.w}
      height={slot.h}
      preserveAspectRatio='xMidYMax meet'
      style={
        art.kind === 'cover' && !onShelf
          ? { filter: 'drop-shadow(0.35px 0.35px 0.3px #0004)' }
          : undefined
      }
      onError={() => setAttempt(attempt + 1)}
    />
  );
};
