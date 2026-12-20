import { useState } from 'react';

import { PRIVATE_BOOK_TITLE } from '@/entities/book';
import { spineInk } from '@/entities/book/model/spinePresentation';
import { TitleSpine } from '@/entities/book/ui/TitleSpine';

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
    if (book.kind === 'spine') {
      return (
        <TitleSpine
          title={book.title}
          color={book.pendingCoverColor ? undefined : book.color}
          cover={book.pendingCoverColor ? book.detail?.cover : null}
          coverFallback={book.detail?.coverFallback}
          x={x}
          y={y}
          w={w}
          h={h}
        />
      );
    }
    const size = Math.min(w * 0.18, 4.2);
    const limit = Math.max(1, Math.floor((w - 3) / size));
    const chars = Array.from(book.title);
    const title =
      chars.length > limit
        ? `${chars.slice(0, limit - 1).join('')}…`
        : book.title;
    const cx = x + w / 2;
    const cy = y + h / 2;
    return (
      <>
        <rect x={x} y={y} width={w} height={h} rx={0.5} fill={book.color} />
        <text
          x={cx}
          y={cy}
          dominantBaseline='central'
          textAnchor='middle'
          fontFamily={CARD_FONT}
          fontSize={size}
          fill={spineInk(book.color)}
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
        pending={
          slot.book.is_public === true &&
          (slot.book.pendingBinding || attempt > 0)
        }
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
