import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';

import { DESK_STACK_MAX, FLOOR_STACK_MAX } from '../model/roomGrowthLayout';
import { SHELF_UNIT, type ShelfBook } from '../model/shelfLayout';
import { DEFAULT_HEIGHT_MM, DEFAULT_THICKNESS_MM } from '../model/toShelfBook';

/**
 * 책상 위·옆 책 더미(HJ, 2026-12-07) — "읽는 중 책은 쌓여 있고, 읽는 책은 펼쳐져 있고,
 * 읽고 싶어요 책도 옆에 쌓여 있고".
 *
 * - 책상 오른쪽 컵 자리: 읽는 중인 책을 눕혀 쌓고 그 위에 컵을 올린다(HJ 12/8 — 책상 끝에 걸쳐
 *   떨어질 것 같던 더미를 안쪽으로). 지금 읽는 책은 독서대·리더가 보여 주므로 펼친 책은 두지 않는다.
 * - 책상 오른쪽 바닥: 읽고 싶어요 책을 눕혀 쌓는다.
 * 눕힌 책은 책등 그림을 90° 돌려 그린다 — 실제로 쌓인 책은 책등이 옆으로 보인다.
 * 읽고 싶어요 책이 많으면 바닥에 여러 더미로 나눠 놓고 전체 권수를 표시한다.
 */
const DESK_TOP = 605.2;
const SINGLE_FLOOR_PILE_MAX = 8;
const BOOKS_PER_FLOOR_PILE = 15;
const FLOOR_PILE_POSITIONS = [
  [420, 707],
  [452, 727],
  [423, 762],
  [455, 769],
  [486, 777],
  [438, 807],
  [470, 814],
] as const;
export { DESK_STACK_MAX, FLOOR_STACK_MAX } from '../model/roomGrowthLayout';

export type DeskStackKind = 'reading' | 'wanted';
export const DESK_STACK_LABEL: Record<DeskStackKind, string> = {
  reading: '읽는 중',
  wanted: '읽고 싶어요',
};

/**
 * 실제 비율(선반 책과 같은 SHELF_UNIT)로 그리면 컵보다 작아서 "책"으로 읽히지 않는다.
 * 눕힌 책은 1.3배 키운다 — 책장보다 앞(보는 사람 쪽)에 있으니 조금 커도 어색하지 않다.
 */
const LYING_SCALE = 1.3;
const LENGTH = 25 * LYING_SCALE;

const thickness = (book: ShelfBook) =>
  Math.max(
    (book.kind === 'spine' ? book.w : (book.spine?.w ?? DEFAULT_THICKNESS_MM)) *
      SHELF_UNIT,
    2.2
  ) * LYING_SCALE;

/** 책마다 길이·좌우가 조금씩 달라야 손으로 쌓은 더미처럼 보인다(id 로 고정 — 새로고침해도 같다) */
const jitter = (id: string, range: number) => {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return ((Math.abs(hash) % 100) / 100 - 0.5) * range;
};

const LyingBook = ({
  book,
  cx,
  bottom,
}: {
  book: ShelfBook;
  cx: number;
  bottom: number;
}) => {
  const t = thickness(book);
  const length = Math.min(LENGTH + 4, (LENGTH * book.h) / DEFAULT_HEIGHT_MM);
  const art = book.kind === 'spine' ? book.art : book.spine?.art;
  const x = cx - length / 2 + jitter(`${book.id}x`, 2.4);
  const y = bottom - t;
  return (
    <g data-desk-book={book.id}>
      <ellipse
        cx={x + length / 2 + 0.2}
        cy={bottom - 0.08}
        rx={length * 0.54}
        ry={Math.min(0.9, t * 0.24)}
        fill='url(#gl-contact-desk)'
        opacity={0.86}
      />
      <rect x={x} y={y} width={length} height={t} fill={book.color} />
      {art && (
        <image
          href={art}
          transform={`translate(${x} ${y + t}) rotate(-90)`}
          width={t}
          height={length}
          preserveAspectRatio='none'
        />
      )}
      <rect x={x} y={y} width={length} height={t} fill='url(#gl-book-lying)' />
      <path
        d={`M${x + 0.25} ${y + 0.28}H${x + length - 0.25}`}
        stroke='#fff6e4'
        strokeWidth={0.32}
        opacity={0.44}
      />
    </g>
  );
};

export const stackHeight = (books: ShelfBook[]) =>
  books.reduce((sum, book) => sum + thickness(book), 0);

type BookPile = {
  books: ShelfBook[];
  cx: number;
  bottom: number;
  heightScale: number;
};

const floorPilesOf = (wanted: ShelfBook[]): BookPile[] => {
  const books = wanted.slice(0, FLOOR_STACK_MAX);
  if (!books.length) return [];

  const [cx, bottom] = FLOOR_PILE_POSITIONS[0];
  if (books.length <= SINGLE_FLOOR_PILE_MAX) {
    return [{ books, cx, bottom, heightScale: 1 }];
  }

  const pileCount = Math.max(2, Math.ceil(books.length / BOOKS_PER_FLOOR_PILE));
  return FLOOR_PILE_POSITIONS.slice(0, pileCount).map(([cx, bottom], index) => {
    const start = Math.floor((index * books.length) / pileCount);
    const end = Math.floor(((index + 1) * books.length) / pileCount);
    const pile = books.slice(start, end);
    return { books: pile, cx, bottom, heightScale: Math.min(0.78, 33 / stackHeight(pile)) };
  });
};

const Stack = ({
  piles,
  list,
  kind,
  onSelect,
}: {
  piles: BookPile[];
  list: ShelfBook[];
  kind: DeskStackKind;
  onSelect?: (kind: DeskStackKind) => void;
}) => {
  const tooltipId = useId();
  const [anchor, setAnchor] = useState<{ left: number; top: number } | null>(
    null
  );
  const label = DESK_STACK_LABEL[kind];
  const floor = kind === 'wanted';
  const multiplePiles = piles.length > 1;
  const widthScale = multiplePiles ? 0.81 : 1;
  const countX = piles[0].cx - (multiplePiles ? 23 : 0);
  const countY = piles[0].bottom + 10;

  useEffect(() => {
    if (!anchor) return;
    const hide = () => setAnchor(null);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [anchor]);

  const show = (element: SVGGElement) => {
    if (!onSelect) return;
    const { left, width, top } = element.getBoundingClientRect();
    setAnchor({
      left: Math.max(
        10,
        Math.min(left + width / 2 - 115, window.innerWidth - 240)
      ),
      top,
    });
  };
  const select = () => {
    setAnchor(null);
    onSelect?.(kind);
  };

  return (
    <>
      <g
        data-desk-stack={kind}
        role={onSelect ? 'button' : undefined}
        tabIndex={onSelect ? 0 : undefined}
        aria-label={onSelect ? `${label} ${list.length}권` : undefined}
        aria-haspopup={onSelect ? 'dialog' : undefined}
        aria-describedby={anchor ? tooltipId : undefined}
        className={onSelect ? 'cursor-pointer' : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse' && event.buttons === 0)
            show(event.currentTarget);
        }}
        onPointerLeave={() => setAnchor(null)}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible'))
            show(event.currentTarget);
        }}
        onBlur={() => setAnchor(null)}
        onClick={onSelect ? select : undefined}
        onKeyDown={(event) => {
          if (!onSelect) return;
          if (event.key === 'Escape') setAnchor(null);
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            select();
          }
        }}
      >
        {piles.map(({ books, cx, bottom, heightScale }) => {
          let bookBottom = 0;
          const height = stackHeight(books);
          return (
            <g
              key={bottom}
              data-desk-book-pile=''
              transform={`translate(${cx} ${bottom}) scale(${widthScale} ${heightScale})`}
            >
              <ellipse
                cx={0}
                cy={floor ? 1 / heightScale : -0.3}
                rx={LENGTH * 0.62}
                ry={floor ? 3.5 / heightScale : 1.65}
                fill={floor ? 'url(#gl-contact-floor)' : 'url(#gl-contact-desk)'}
                opacity={0.82}
              />
              {floor && (
                <ellipse
                  cx={0}
                  cy={0.25 / heightScale}
                  rx={LENGTH * 0.53}
                  ry={1.4 / heightScale}
                  fill='url(#gl-contact-floor)'
                />
              )}
              {books.map((book) => {
                const position = bookBottom;
                bookBottom -= thickness(book);
                return <LyingBook key={book.id} book={book} cx={0} bottom={position} />;
              })}
              {onSelect && (
                <rect
                  x={-LENGTH * 0.65}
                  y={-height - 2}
                  width={LENGTH * 1.3}
                  height={height + 5}
                  fill='transparent'
                  pointerEvents='all'
                />
              )}
            </g>
          );
        })}
        {floor && (
          <g data-wanted-count={list.length} aria-hidden='true'>
            <rect
              x={countX - 30}
              y={countY - 6}
              width={60}
              height={12}
              rx={6}
              fill='#253852'
              fillOpacity={0.89}
              pointerEvents={onSelect ? 'all' : 'none'}
            />
            <text
              x={countX}
              y={countY}
              textAnchor='middle'
              dominantBaseline='central'
              fill='#fff7e8'
              fontSize={5.5}
              fontWeight={650}
              pointerEvents='none'
            >
              {label} · {list.length}권
            </text>
          </g>
        )}
      </g>
      {anchor &&
        createPortal(
          <div
            id={tooltipId}
            role='tooltip'
            style={{ left: anchor.left, top: anchor.top - 8 }}
            className='pointer-events-none fixed z-30 w-[230px] max-w-[calc(100%-20px)] -translate-y-full rounded-xl border border-line bg-card px-3 py-2 text-text-strong shadow-lg'
          >
            <p className='text-xs font-semibold'>
              {label} · {list.length}권
            </p>
            {floor && list.length > FLOOR_STACK_MAX && (
              <p className='mt-0.5 text-[11px] text-text-subtle'>
                바닥에는 최대 {FLOOR_STACK_MAX}권을 쌓아 보여요.
              </p>
            )}
            <ul className='mt-1 space-y-0.5 text-xs text-text-body'>
              {list.slice(0, 2).map((book) => (
                <li key={book.id} className='truncate'>
                  {book.title}
                </li>
              ))}
            </ul>
            {list.length > 2 && (
              <p className='mt-1 text-[11px] text-text-subtle'>
                외 {list.length - 2}권
              </p>
            )}
          </div>,
          document.body
        )}
    </>
  );
};

/** 책상 위 더미의 기본 자리 — 컵 옆, 책상 끝보다 안쪽 */
export const DESK_STACK_CX = 359;
export const DESK_STACK_LEFT_CX = 166;

/** 책상 위에 쌓이는 읽는 중 책 */
export const deskStackOf = (reading: ShelfBook[]) =>
  reading.slice(0, DESK_STACK_MAX);

export const DeskBooks = ({
  reading,
  wanted,
  deskVisible,
  deskStackCx,
  onSelect,
}: {
  reading: ShelfBook[];
  wanted: ShelfBook[];
  deskVisible: boolean;
  deskStackCx: number;
  onSelect?: (kind: DeskStackKind) => void;
}) => {
  const deskStack = deskStackOf(reading);
  const floorPiles = floorPilesOf(wanted);
  return (
    <g data-layer='desk-books'>
      <defs>
        <linearGradient id='gl-book-lying' x1='0' y1='0' x2='0' y2='1'>
          <stop offset='0' stopColor='#fff' stopOpacity={0.18} />
          <stop offset='0.25' stopColor='#fff' stopOpacity={0} />
          <stop offset='0.65' stopColor='#362a27' stopOpacity={0} />
          <stop offset='1' stopColor='#362a27' stopOpacity={0.42} />
        </linearGradient>
      </defs>
      {deskVisible && deskStack.length > 0 && (
        <Stack
          piles={[{ books: deskStack, cx: deskStackCx, bottom: DESK_TOP, heightScale: 1 }]}
          list={reading}
          kind='reading'
          onSelect={onSelect}
        />
      )}
      {floorPiles.length > 0 && (
        <Stack piles={floorPiles} list={wanted} kind='wanted' onSelect={onSelect} />
      )}
    </g>
  );
};
