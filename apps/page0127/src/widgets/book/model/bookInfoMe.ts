import type { ReaderEntry } from './bookReaders';
import type { Book } from '@/entities/book';

export const readingStatusLabels = {
  want_to_read: '읽고 싶어요',
  reading: '읽는 중',
  completed: '완독',
} satisfies Record<Book['status'], string>;

export type LibraryRecord = Pick<Book, 'id' | 'status'>;

/** 책 정보 화면 "나의 기록"에 필요한 필드만 */
export type MyBookMemoData = Pick<
  Book,
  | 'status'
  | 'rating'
  | 'is_life_book'
  | 'one_line_review'
  | 'personal_memo'
  | 'tags'
>;

/** GET /api/books/info/[isbn]/me 응답 — 책 정보 페이지의 "나만의 부분" */
export type BookInfoMe = {
  /** 내 서재에 이 책이 있나 (담기 버튼) */
  isInLibrary: boolean;
  /** 최근 수정한 내 서재 기록. 전체 도서 ID와 구분한다. */
  record: LibraryRecord | null;
  /** 나의 기록 — 서재에 없으면 null */
  myBook: MyBookMemoData | null;
  /** 나와 이어진 리더(나·팔로잉·팔로워) 얼굴과 그 수 */
  readers: { items: ReaderEntry[]; total: number };
};

export const toMyBookMemo = (book: MyBookMemoData): MyBookMemoData => ({
  status: book.status,
  rating: book.rating,
  is_life_book: book.is_life_book,
  one_line_review: book.one_line_review,
  personal_memo: book.personal_memo,
  tags: book.tags,
});

export const bookInfoMeKey = (isbn: string, viewerId: string | null) =>
  ['books', 'info-me', isbn, viewerId] as const;
