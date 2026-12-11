import { parseYes24CoverItemId, yes24CoverLoader } from '@repo/ui';

import {
  getCompletedYear,
  PRIVATE_BOOK_TITLE,
  toCoverSource,
} from '@/entities/book';

import type { Book } from '@/entities/book';

/**
 * 공유 카드(HJ, 2026-12-07) — 서재 그림 아래에 "누구의 서재 · 올해 몇 권 · 올해의 책"을 얹은 9:16 카드.
 * 사람들이 스토리에 올리는 독서 카드는 그림만이 아니라 "내 숫자와 내 책 한 권"이 있어야 자랑이 된다.
 */
export type ShareCardInfo = {
  ownerName: string;
  year: number;
  /** 올해 다 읽은 책 수 */
  yearCount: number;
  /** 지금까지 다 읽은 책 수 */
  totalCount: number;
  yearBook: { title: string; cover: string | null } | null;
};

type YearBookFields = Pick<
  Book,
  | 'id'
  | 'title'
  | 'completed_date'
  | 'completed_year'
  | 'rating'
  | 'is_life_book'
  | 'cover_image'
  | 'provider_item_id'
  | 'spine_image'
>;

/** 카드 속 표지는 화면에서 60px 안팎 — 2배 화면까지 덮는 YES24 300px 사본 */
const cardCover = (src: string | null) =>
  src && parseYes24CoverItemId(src)
    ? yes24CoverLoader({ src, width: 300 })
    : src;

/**
 * 올해의 책 — 올해(서울 기준) 다 읽은 책 중 인생책 → 별점 높은 책 → 가장 최근에 다 읽은 책.
 * 방문자에게 가린 비공개 책은 고르지 않는다(제목·표지가 드러나면 안 된다).
 */
export const pickYearBook = (
  books: YearBookFields[],
  year: number
): YearBookFields | null => {
  const candidates = books.filter(
    (book) =>
      getCompletedYear(book) === year &&
      !(book.title === PRIVATE_BOOK_TITLE && !book.spine_image)
  );
  if (!candidates.length) return null;
  return [...candidates].sort((a, b) => {
    if (a.is_life_book !== b.is_life_book) return a.is_life_book ? -1 : 1;
    const rating = (b.rating ?? 0) - (a.rating ?? 0);
    if (rating !== 0) return rating;
    return (b.completed_date ?? '').localeCompare(a.completed_date ?? '');
  })[0];
};

export const toShareCardInfo = (
  ownerName: string,
  books: YearBookFields[],
  year: number
): ShareCardInfo => {
  const yearBook = pickYearBook(books, year);
  return {
    ownerName,
    year,
    yearCount: books.filter((book) => getCompletedYear(book) === year).length,
    totalCount: books.length,
    yearBook: yearBook
      ? { title: yearBook.title, cover: cardCover(toCoverSource(yearBook).src) }
      : null,
  };
};

/** 서울 기준 올해 */
export const seoulYear = (date: Date): number =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
    }).format(date)
  );
