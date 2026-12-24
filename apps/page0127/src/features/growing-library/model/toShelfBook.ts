import { parseYes24CoverItemId, yes24CoverLoader } from '@repo/ui';

import {
  isTopRated,
  PRIVATE_BOOK_TITLE,
  toCoverSource,
  toSpineSource,
} from '@/entities/book';
import {
  type CatalogBookDimensions,
  DEFAULT_THICKNESS_MM,
  editionDimensions,
  positive,
  thicknessMm,
} from '@/entities/book/model/shelfDimensions';
import {
  DEFAULT_SPINE_COLOR,
  spinePresentation,
} from '@/entities/book/model/spinePresentation';
export {
  type CatalogBookDimensions,
  DEFAULT_THICKNESS_MM,
  thicknessMm,
} from '@/entities/book/model/shelfDimensions';
import {
  COVER_RATIO,
  DEFAULT_HEIGHT_MM,
  displayHeightMm,
  shelfHeightMm,
} from '@/entities/book/model/shelfHeight';

import type { ShelfBook } from './shelfLayout';
import type { Book } from '@/entities/book';
import type { Binding } from '@/entities/book/model/spinePresentation';

export {
  COVER_WIDTH_MM,
  DEFAULT_HEIGHT_MM,
} from '@/entities/book/model/shelfHeight';

/** 북커버 씌운 비공개 책의 바탕색 — 무슨 책인지 드러나지 않게 모두 같은 색 */
export const PRIVATE_BOOK_COLOR = '#cbbfae';

/**
 * 서재 책(Book) → 선반에 꽂을 책.
 *
 * 책등 그림은 공개 서재 책장과 같은 toSpineSource 규칙(YES24 작은 사본 먼저, Storage 사본은 대체)을 쓴다.
 * 공개 책등의 분석 전 바탕은 네이비로 통일한다.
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

export function toShelfBook(
  book: Book,
  dimensions?: CatalogBookDimensions
): ShelfBook {
  const isPrivate =
    book.is_masked || (book.title === PRIVATE_BOOK_TITLE && !book.spine_image);
  const cover = isPrivate ? null : toCoverSource(book);
  const color = isPrivate
    ? PRIVATE_BOOK_COLOR
    : ((book.is_public ? book.shelf_spine_color : undefined) ??
      DEFAULT_SPINE_COLOR);
  const record = {
    ...(book.is_public && !isPrivate && !book.shelf_spine_color && cover?.src
      ? { pendingCoverColor: true }
      : {}),
    category: isPrivate ? null : book.category,
    is_public: book.is_public === true,
    ...(isPrivate && { is_masked: true }),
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
  const catalog = isPrivate
    ? undefined
    : editionDimensions(book.isbn, dimensions);
  const recordedWidth = positive(catalog?.width_mm);
  const height = displayHeightMm(catalog);
  const width = recordedWidth
    ? recordedWidth * (height / shelfHeightMm(catalog))
    : height * COVER_RATIO;
  // 가장 낮은 벽 선반에도 담을 수 있도록 큰 판형은 같은 비율로 줄인다.
  const scale = Math.min(1, 285 / height, 280 / width);
  const thickness = isPrivate
    ? thicknessMm({ thickness_mm: null })
    : thicknessMm(
        {
          thickness_mm:
            positive(book.thickness_mm) ??
            positive(catalog?.thickness_mm) ??
            null,
          page_count: book.page_count,
        },
        catalog?.seriesThickness
      );
  const { width: spineWidth, binding } = spinePresentation(
    !isPrivate && book.is_public && src ? book.shelf_spine : undefined,
    height,
    thickness
  );
  const spine = {
    ...(book.is_public && !isPrivate && src && !book.shelf_spine
      ? { pendingBinding: true }
      : {}),
    w: spineWidth * scale,
    art: src,
    fallbackArt: fallbackSrc,
    ...(binding ? { binding } : {}),
  };

  if (cover && isTopRated(book.rating, book.is_life_book)) {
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

// 공유 이미지와 영상은 현재 책장 순서를 유지한다. 실제 표지·본문은 공개 목록에서도
// 같은 기록이 확인될 때만 사용한다. 가린 칸에는 원본 객체를 복사하지 않는다.
export function toSharedShelfBooks(
  books: readonly ShelfBook[],
  publicBooks: readonly ShelfBook[]
): ShelfBook[] {
  const allowed = new Map(publicBooks
    .filter((book) => book.is_public === true && !book.is_masked)
    .map((book) => [book.id, book]));
  return books.map((book, index) => {
    const visible = allowed.get(book.id);
    if (visible && book.is_public === true && !book.is_masked) return visible;
    return {
      id: `masked-replay-${index}`,
      title: PRIVATE_BOOK_TITLE,
      kind: 'spine',
      w: DEFAULT_THICKNESS_MM,
      h: DEFAULT_HEIGHT_MM,
      color: PRIVATE_BOOK_COLOR,
      art: null,
      detail: null,
      category: null,
      is_public: false,
      is_masked: true,
      completedOn: book.completedOn?.slice(0, 7) ?? null,
    };
  });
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
  /** 실제 책처럼 미리 뽑아 둔 책등 색(scripts/demo/demo-spine-bindings.ts) */
  binding?: Binding;
};

export const toDemoShelfBook = (book: DemoBookJson): ShelfBook => ({
  id: `demo-${book.id}`,
  title: book.title,
  kind: book.kind,
  w: book.w,
  h: book.h,
  color: `rgb(${book.color.join(',')})`,
  art: book.art,
  ...(book.binding ? { binding: book.binding } : {}),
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
