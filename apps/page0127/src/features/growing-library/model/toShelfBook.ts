import { PRIVATE_BOOK_TITLE, toSpineSource } from '@/entities/book';
import { SPINE_TONE_COLORS, spineTone } from '@/entities/book/model/spineTone';

import type { ShelfBook } from './shelfLayout';
import type { Book } from '@/entities/book';

/** 높이를 모르는 책 — 국내 단행본(신국판 225mm, 46판 188mm) 사이 값 */
export const DEFAULT_HEIGHT_MM = 210;

/** 두께도 쪽수도 모르는 책 — 운영 중앙값(20mm) */
export const DEFAULT_THICKNESS_MM = 20;

/** 북커버 씌운 비공개 책의 바탕색 — 무슨 책인지 드러나지 않게 모두 같은 색 */
export const PRIVATE_BOOK_COLOR = '#cbbfae';

/**
 * 두께(mm)를 정한다: 실측 thickness_mm → 쪽수로 어림 → 기본값.
 * 쪽수 어림은 모조지 80g 기준 한 장(2쪽) 0.1mm + 양장·표지 2mm 다.
 * 너무 얇거나 두꺼운 값은 선반에서 읽을 수 있는 범위(8~60mm)로 자른다.
 */
export const thicknessMm = (
  book: Pick<Book, 'thickness_mm' | 'page_count'>
): number => {
  if (typeof book.thickness_mm === 'number' && book.thickness_mm > 0) {
    return Math.min(Math.max(book.thickness_mm, 8), 60);
  }
  if (typeof book.page_count === 'number' && book.page_count > 0) {
    return Math.min(Math.max(book.page_count * 0.05 + 2, 8), 60);
  }
  return DEFAULT_THICKNESS_MM;
};

/**
 * 서재 책(Book) → 선반에 꽂을 책.
 *
 * 책등 그림은 공개 서재 책장과 같은 toSpineSource 규칙(YES24 작은 사본 먼저, Storage 사본은 대체)을 쓴다.
 * 그림이 없으면 spineTone 의 여덟 색 중 책 id 로 고정한 색 — 새로고침해도, 서버와 브라우저가
 * 그려도 같은 색이어야 hydration 경고가 나지 않는다.
 * 방문자에게 가린 비공개 책(PRIVATE_BOOK_TITLE)은 그림 없이 같은 색 한 가지로만 꽂는다.
 */
export const toShelfBook = (book: Book): ShelfBook => {
  const isPrivate = book.title === PRIVATE_BOOK_TITLE && !book.spine_image;
  const { src, fallbackSrc } = isPrivate
    ? { src: null, fallbackSrc: null }
    : toSpineSource(book);

  return {
    id: book.id,
    title: book.title,
    kind: 'spine',
    w: thicknessMm(book),
    h: DEFAULT_HEIGHT_MM,
    color: isPrivate
      ? PRIVATE_BOOK_COLOR
      : SPINE_TONE_COLORS[spineTone(book.id)],
    art: src,
    fallbackArt: fallbackSrc,
  };
};

/** 시안 catalog.js 에서 뽑은 데모 책(public/images/library-preview/demo-books.json) 한 권 */
export type DemoBookJson = {
  id: string;
  title: string;
  kind: 'spine' | 'cover';
  w: number;
  h: number;
  color: [number, number, number];
  art: string;
};

export const toDemoShelfBook = (book: DemoBookJson): ShelfBook => ({
  id: `demo-${book.id}`,
  title: book.title,
  kind: book.kind,
  w: book.w,
  h: book.h,
  color: `rgb(${book.color.join(',')})`,
  art: book.art,
  demo: true,
});

/**
 * 선반에 꽂을 순서 — 먼저 다 읽은 책이 먼저(왼쪽 아래부터) 꽂힌다.
 * "자라는" 서재라서 새로 다 읽은 책은 늘 끝에 붙어야 한다. 그래야 첫 책이 벽 선반 1단 첫자리에 남는다.
 * 완독일을 모르는 책은 등록 시각으로 줄 세운다.
 */
export const compareShelfOrder = (
  a: Pick<Book, 'id' | 'completed_date' | 'created_at'>,
  b: Pick<Book, 'id' | 'completed_date' | 'created_at'>
): number => {
  const aKey = a.completed_date ?? a.created_at.slice(0, 10);
  const bKey = b.completed_date ?? b.created_at.slice(0, 10);
  if (aKey !== bKey) return aKey < bKey ? -1 : 1;
  if (a.created_at !== b.created_at)
    return a.created_at < b.created_at ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
};
