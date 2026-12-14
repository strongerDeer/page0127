import { parseYes24CoverItemId, yes24CoverLoader } from '@repo/ui';

import {
  isTopRated,
  PRIVATE_BOOK_TITLE,
  toCoverSource,
  toSpineSource,
} from '@/entities/book';
import { SPINE_TONE_COLORS, spineTone } from '@/entities/book/model/spineTone';

import type { ShelfBook } from './shelfLayout';
import type { Book } from '@/entities/book';

/** 미리보기와 가린 책에 쓰는 표준 높이 */
export const DEFAULT_HEIGHT_MM = 210;

/** 두께도 쪽수도 모르는 책 — 운영 중앙값(20mm) */
export const DEFAULT_THICKNESS_MM = 20;

/**
 * 표지가 앞을 보게 세운 책의 폭 — 국내 단행본 표지 비율(가로:세로 ≈ 2:3).
 * 시안의 표지 책(125~129mm × 182~197mm)과 같은 비율이다.
 */
export const COVER_WIDTH_MM = 140;
const COVER_RATIO = COVER_WIDTH_MM / DEFAULT_HEIGHT_MM;

// 판형 정보가 없으면 국내 단행본 높이 범위에서 ISBN마다 같은 추정값을 쓴다.
const ESTIMATED_HEIGHTS_MM = [188, 195, 203, 207, 210, 215, 220, 225] as const;

export const estimateShelfHeight = (key: string, width?: number) =>
  width ? width / COVER_RATIO : ESTIMATED_HEIGHTS_MM[spineTone(key)];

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
 *
 * 5점이거나 인생책이면 표지가 앞을 보게 세운다 — 공개 서재 책장(PublicBookShelf)과 같은
 * isTopRated 규칙이다(HJ A안, 2026-12-07). 서재 화면과 규칙이 다르면 "왜 여기선 책등이지?"가 된다.
 * 가린 비공개 책은 별점이 지워져 있어(maskPrivateBooks) 저절로 책등으로 남는다.
 */
/**
 * 장면 속 표지는 화면에서 폭 20~40px 이다 — YES24 가장 작은 사본(M, 151px · 14KB)이면 2배 화면도 덮는다.
 * 크기 없는 YES24 주소를 그대로 쓰면 원본(XL, 249KB)이 온다.
 */
const smallCover = (src: string | null): string | null =>
  src && parseYes24CoverItemId(src)
    ? yes24CoverLoader({ src, width: 150 })
    : src;

/** 다 읽은 날 — 날짜를 알면 날짜, 해만 알면 해 */
const completedOnOf = (book: Book): string | null =>
  book.completed_date ??
  (book.completed_year ? String(book.completed_year) : null);

export type CatalogBookDimensions = {
  width_mm: number | null;
  height_mm: number | null;
  thickness_mm: number | null;
};

export const toShelfBook = (
  book: Book,
  dimensions?: CatalogBookDimensions
): ShelfBook => shelfBookFromRecord(book, false, dimensions);

export const toFirstShelfBook = (
  book: Book,
  dimensions?: CatalogBookDimensions
): ShelfBook => shelfBookFromRecord(book, true, dimensions);

const positive = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : undefined;

function shelfBookFromRecord(
  book: Book,
  showCover: boolean,
  dimensions?: CatalogBookDimensions
): ShelfBook {
  const isPrivate = book.title === PRIVATE_BOOK_TITLE && !book.spine_image;
  const cover = isPrivate ? null : toCoverSource(book);
  const color = isPrivate
    ? PRIVATE_BOOK_COLOR
    : SPINE_TONE_COLORS[spineTone(book.id)];
  const record = {
    category: isPrivate ? null : book.category,
    is_public: book.is_public,
    completedOn: completedOnOf(book),
    detail: !cover
      ? null
      : {
          author: book.author,
          cover: smallCover(cover.src),
          coverFallback: cover.fallbackSrc,
          rating: book.rating,
          lifeBook: book.is_life_book,
          review: book.one_line_review,
          completedOn: completedOnOf(book),
        },
  };

  const { src, fallbackSrc } = isPrivate
    ? { src: null, fallbackSrc: null }
    : toSpineSource(book);
  const catalog = isPrivate ? undefined : dimensions;
  const recordedWidth = positive(catalog?.width_mm);
  const height = isPrivate
    ? DEFAULT_HEIGHT_MM
    : (positive(catalog?.height_mm) ??
      estimateShelfHeight(book.isbn || book.id, recordedWidth));
  const width = recordedWidth ?? height * COVER_RATIO;
  // 가장 낮은 벽 선반에도 담을 수 있도록 큰 판형은 같은 비율로 줄인다.
  const scale = Math.min(1, 285 / height, 280 / width);
  const thickness = thicknessMm({
    thickness_mm:
      positive(book.thickness_mm) ?? positive(catalog?.thickness_mm) ?? null,
    page_count: book.page_count,
  });
  const spine = { w: thickness * scale, art: src, fallbackArt: fallbackSrc };

  if (cover && (showCover || isTopRated(book.rating, book.is_life_book))) {
    return {
      id: book.id,
      title: book.title,
      kind: 'cover',
      w: width * scale,
      h: height * scale,
      color,
      art: record.detail?.cover ?? null,
      fallbackArt: cover.fallbackSrc,
      spine,
      ...record,
    };
  }

  return {
    id: book.id,
    title: book.title,
    kind: 'spine',
    ...spine,
    h: height * scale,
    color,
    ...record,
  };
}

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
 * 완독 연도만 알면 그해 말, 완독 시점을 모르면 등록 시각을 사용한다.
 */
export const compareShelfOrder = (
  a: Pick<Book, 'id' | 'completed_date' | 'created_at'> &
    Partial<Pick<Book, 'completed_year'>>,
  b: Pick<Book, 'id' | 'completed_date' | 'created_at'> &
    Partial<Pick<Book, 'completed_year'>>
): number => {
  const aKey =
    a.completed_date ??
    (a.completed_year
      ? `${a.completed_year}-12-31`
      : a.created_at.slice(0, 10));
  const bKey =
    b.completed_date ??
    (b.completed_year
      ? `${b.completed_year}-12-31`
      : b.created_at.slice(0, 10));
  if (aKey !== bKey) return aKey < bKey ? -1 : 1;
  if (a.created_at !== b.created_at)
    return a.created_at < b.created_at ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
};
