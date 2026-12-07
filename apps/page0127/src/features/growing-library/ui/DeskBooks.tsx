import { SHELF_UNIT, type ShelfBook } from '../model/shelfLayout';

/**
 * 책상 위·옆 책 더미(HJ, 2026-12-07) — "읽는 중 책은 쌓여 있고, 읽는 책은 펼쳐져 있고,
 * 읽고 싶어요 책도 옆에 쌓여 있고".
 *
 * - 책상 오른쪽(컵 옆): 읽는 중인 책을 눕혀 쌓고, 맨 위에 지금 읽는 책을 펼쳐 둔다.
 * - 책상 오른쪽 바닥: 읽고 싶어요 책을 눕혀 쌓는다.
 * 눕힌 책은 책등 그림을 90° 돌려 그린다 — 실제로 쌓인 책은 책등이 옆으로 보인다.
 * 너무 높이 쌓이면 장면을 가리니 보이는 권수에 상한을 둔다(나머지는 캡션 숫자로).
 */
const DESK_TOP = 605.2;
const FLOOR = 707;
export const DESK_STACK_MAX = 5;
export const FLOOR_STACK_MAX = 8;

/**
 * 실제 비율(선반 책과 같은 SHELF_UNIT)로 그리면 컵보다 작아서 "책"으로 읽히지 않는다.
 * 눕힌 책은 1.3배 키운다 — 책장보다 앞(보는 사람 쪽)에 있으니 조금 커도 어색하지 않다.
 */
const LYING_SCALE = 1.3;
const LENGTH = 25 * LYING_SCALE;

const thickness = (book: ShelfBook) =>
  Math.max((book.kind === 'spine' ? book.w : 20) * SHELF_UNIT, 2.2) *
  LYING_SCALE;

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
  const length = LENGTH + jitter(book.id, 4);
  const x = cx - length / 2 + jitter(`${book.id}x`, 2.4);
  const y = bottom - t;
  return (
    <g data-desk-book={book.id}>
      <rect x={x} y={y} width={length} height={t} fill={book.color} />
      {book.art && book.kind === 'spine' && (
        <image
          href={book.art}
          transform={`translate(${x} ${y + t}) rotate(-90)`}
          width={t}
          height={length}
          preserveAspectRatio='none'
        />
      )}
      {/* 책 위아래 모서리 그늘 — 권 사이 틈 */}
      <rect x={x} y={y} width={length} height={t} fill='url(#gl-book-lying)' />
    </g>
  );
};

const stackHeight = (books: ShelfBook[]) =>
  books.reduce((sum, book) => sum + thickness(book), 0);

const Stack = ({
  books,
  cx,
  bottom,
}: {
  books: ShelfBook[];
  cx: number;
  bottom: number;
}) => {
  // 아래 책부터 쌓는다 — i 번째 책의 바닥 = 아래 책들 두께를 뺀 높이
  const bottoms = books.map(
    (_, i) => bottom - stackHeight(books.slice(0, i))
  );
  return (
    <>
      <ellipse
        cx={cx}
        cy={bottom - 0.3}
        rx={LENGTH * 0.6}
        ry={1.6}
        fill='#2c3e55'
        opacity={0.22}
      />
      {books.map((book, i) => (
        <LyingBook key={book.id} book={book} cx={cx} bottom={bottoms[i]} />
      ))}
    </>
  );
};

/** 펼친 책 — 앞에서 본 모습이라 얇은 쐐기 두 장(양쪽 쪽)이 가운데로 모인다 */
const OpenBook = ({
  book,
  cx,
  bottom,
}: {
  book: ShelfBook;
  cx: number;
  bottom: number;
}) => {
  const half = LENGTH * 0.55;
  return (
    <g data-open-book={book.id}>
      <rect
        x={cx - half - 0.6}
        y={bottom - 1.1}
        width={half * 2 + 1.2}
        height={1.1}
        rx={0.4}
        fill={book.color}
      />
      <path
        d={`M${cx} ${bottom - 1.1} Q${cx - half * 0.45} ${bottom - 4.6} ${cx - half} ${bottom - 3} L${cx - half} ${bottom - 1.1} Z`}
        fill='#fbf7ee'
        stroke='#ddd3c2'
        strokeWidth={0.25}
      />
      <path
        d={`M${cx} ${bottom - 1.1} Q${cx + half * 0.45} ${bottom - 4.6} ${cx + half} ${bottom - 3} L${cx + half} ${bottom - 1.1} Z`}
        fill='#f6f0e4'
        stroke='#ddd3c2'
        strokeWidth={0.25}
      />
      <path
        d={`M${cx} ${bottom - 1.1} L${cx} ${bottom - 3.4}`}
        stroke='#cfc3ae'
        strokeWidth={0.3}
      />
    </g>
  );
};

export const DeskBooks = ({
  reading,
  wanted,
  deskVisible,
}: {
  reading: ShelfBook[];
  wanted: ShelfBook[];
  deskVisible: boolean;
}) => {
  const [open, ...readingRest] = reading;
  const deskStack = readingRest.slice(0, DESK_STACK_MAX - 1);
  const floorStack = wanted.slice(0, FLOOR_STACK_MAX);
  // 컵(341~365) 오른쪽, 책상 끝에 살짝 걸치게 — 실제로도 책 더미는 책상 모서리에 쌓는다
  const deskCx = 381;
  return (
    <g data-layer='desk-books'>
      <defs>
        <linearGradient id='gl-book-lying' x1='0' y1='0' x2='0' y2='1'>
          <stop offset='0' stopColor='#fff' stopOpacity={0.18} />
          <stop offset='0.25' stopColor='#fff' stopOpacity={0} />
          <stop offset='0.8' stopColor='#1f2f45' stopOpacity={0} />
          <stop offset='1' stopColor='#1f2f45' stopOpacity={0.35} />
        </linearGradient>
      </defs>
      {deskVisible && open && (
        <>
          <Stack books={deskStack} cx={deskCx} bottom={DESK_TOP} />
          <OpenBook
            book={open}
            cx={deskCx}
            bottom={DESK_TOP - stackHeight(deskStack)}
          />
        </>
      )}
      {floorStack.length > 0 && (
        <Stack books={floorStack} cx={420} bottom={FLOOR} />
      )}
    </g>
  );
};
