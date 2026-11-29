import { mapToMainCategory } from '@/shared/lib/categoryMapper';

import { primaryAuthor } from '@/entities/book/model/bookMetaTitle';
import { getCompletedYear } from '@/entities/book/model/completedWhen';
import { isRated } from '@/entities/book/model/rating';

import type {
  AuthorArc,
  AutobiographyBook,
  AutobiographyFacts,
  CategoryShare,
  FactBook,
  RereadArc,
  YearFacts,
} from './types';

/** 장부에 남기는 작가 흐름 수 — 글 한 꼭지에 담을 만큼 */
export const AUTHOR_ARCS_MAX = 6;

/** 프롬프트·장부에서 책을 가리키는 번호 (취향 분석의 B1, B2… 와 같은 방식) */
export const toFactBookKey = (index: number): string => `B${index + 1}`;

/** 제목 대조용 — 띄어쓰기·문장부호 차이는 같은 책으로 본다 */
const normalize = (text: string): string =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '');

/**
 * 같은 책인지 가르는 열쇠. ISBN 이 있으면 ISBN, 없으면(직접 입력) 제목+작가.
 * 재독은 books 에 새 행으로 들어가므로 이 열쇠가 같은 행들이 "다시 읽은 책"이다.
 */
const sameBookKey = (book: AutobiographyBook): string =>
  book.isbn
    ? `isbn:${book.isbn}`
    : `t:${normalize(book.title)}:${normalize(book.author ?? '')}`;

/**
 * 읽은 순서 정렬 열쇠. 날짜를 모르고 연도만 아는 책은 그해 맨 끝에 둔다
 * (그해 장에는 들어가되, 날짜 있는 책 사이에 끼어 순서를 흐리지 않게).
 */
const readAtKey = (book: AutobiographyBook, year: number): string =>
  `${book.completed_date ?? `${year}-12-31`}|${book.created_at}`;

const toShare = (count: number, total: number): number =>
  total === 0 ? 0 : Math.round((count / total) * 100);

const round1 = (value: number): number => Math.round(value * 10) / 10;

/**
 * 완독 책 목록 → 자서전 장부.
 *
 * 순수 함수다 — 같은 책 목록이면 언제나 같은 장부가 나온다. 그래서 숫자는 테스트로 잠글 수 있고,
 * AI 는 이 장부를 "읽기만" 한다.
 *
 * 규칙:
 * - 완독 연도를 모르는 책은 장에 넣지 않는다(undatedCount 로만 센다)
 * - 별점 0(평가 안 함)·null 은 별점 통계에서 뺀다. 옮겨 온 기록의 3점은 진짜 별점으로 센다
 *   (2026-11-29 HJ "일단 그냥 3점으로")
 * - 분야는 서재 분야 균형과 같은 9칸(mapToMainCategory)으로 묶는다
 */
export const buildAutobiographyFacts = (
  completedBooks: AutobiographyBook[]
): AutobiographyFacts | null => {
  const dated = completedBooks.flatMap((book) => {
    const year = getCompletedYear(book);
    return year ? [{ book, year }] : [];
  });
  if (dated.length === 0) return null;

  dated.sort((a, b) =>
    readAtKey(a.book, a.year).localeCompare(readAtKey(b.book, b.year))
  );

  // 1. 책마다 번호·회독 차례를 붙인다
  const readingsSoFar = new Map<string, number>();
  const books: FactBook[] = dated.map(({ book, year }, index) => {
    const sameKey = sameBookKey(book);
    const readingNumber = (readingsSoFar.get(sameKey) ?? 0) + 1;
    readingsSoFar.set(sameKey, readingNumber);
    const review = book.one_line_review?.trim() || null;
    return {
      key: toFactBookKey(index),
      id: book.id,
      title: book.title,
      author: book.author ? primaryAuthor(book.author) || null : null,
      year,
      monthDay: book.completed_date
        ? `${book.completed_date.slice(5, 7)}.${book.completed_date.slice(8, 10)}`
        : null,
      category: mapToMainCategory(book.category),
      rating: isRated(book.rating) ? book.rating : null,
      isLifeBook: book.is_life_book,
      readingNumber,
      review,
      coverImage: book.cover_image,
      providerItemId: book.provider_item_id,
    };
  });

  // 2. 한 해 = 한 장
  const byYear = new Map<number, FactBook[]>();
  for (const book of books) {
    const list = byYear.get(book.year) ?? [];
    list.push(book);
    byYear.set(book.year, list);
  }

  const years: YearFacts[] = [...byYear.entries()]
    .sort(([a], [b]) => a - b)
    .map(([year, list]) => {
      const rated = list.flatMap((book) =>
        book.rating === null ? [] : [book.rating]
      );
      const categoryCounts = new Map<CategoryShare['category'], number>();
      for (const book of list) {
        categoryCounts.set(
          book.category,
          (categoryCounts.get(book.category) ?? 0) + 1
        );
      }
      const months = new Set(
        list.flatMap((book) =>
          book.monthDay ? [book.monthDay.slice(0, 2)] : []
        )
      );
      return {
        year,
        count: list.length,
        ratedCount: rated.length,
        fiveShare:
          rated.length === 0
            ? null
            : toShare(rated.filter((r) => r === 5).length, rated.length),
        averageRating:
          rated.length === 0
            ? null
            : round1(rated.reduce((sum, r) => sum + r, 0) / rated.length),
        lifeBookCount: list.filter((book) => book.isLifeBook).length,
        reviewCount: list.filter((book) => book.review).length,
        rereadCount: list.filter((book) => book.readingNumber > 1).length,
        activeMonths: months.size,
        categories: [...categoryCounts.entries()]
          .map(([category, count]) => ({
            category,
            count,
            share: toShare(count, list.length),
          }))
          // 많은 순, 같으면 이름 순 — 같은 입력이면 같은 순서가 나와야 테스트가 잠긴다
          .sort(
            (a, b) => b.count - a.count || a.category.localeCompare(b.category)
          ),
        highlightKeys: list
          .filter((book) => book.isLifeBook || book.rating === 5)
          .map((book) => book.key),
      };
    });

  // 3. 다시 읽은 책 — 같은 열쇠의 기록이 둘 이상
  const groups = new Map<string, FactBook[]>();
  dated.forEach(({ book }, index) => {
    const key = sameBookKey(book);
    const list = groups.get(key) ?? [];
    list.push(books[index]);
    groups.set(key, list);
  });
  const rereads: RereadArc[] = [...groups.values()]
    .filter((list) => list.length > 1)
    .map((list) => ({
      title: list[0].title,
      author: list[0].author,
      readings: list.map((book) => ({
        key: book.key,
        year: book.year,
        rating: book.rating,
      })),
    }));

  // 4. 같은 작가 — 서로 다른 책 2권 이상, 많이 읽은 순
  const byAuthor = new Map<string, FactBook[]>();
  for (const book of books) {
    if (!book.author || book.readingNumber > 1) continue;
    const list = byAuthor.get(book.author) ?? [];
    list.push(book);
    byAuthor.set(book.author, list);
  }
  const authors: AuthorArc[] = [...byAuthor.entries()]
    .filter(([, list]) => list.length > 1)
    .sort(
      ([nameA, a], [nameB, b]) =>
        b.length - a.length || nameA.localeCompare(nameB)
    )
    .slice(0, AUTHOR_ARCS_MAX)
    .map(([author, list]) => ({
      author,
      books: list.map((book) => ({
        key: book.key,
        title: book.title,
        year: book.year,
        rating: book.rating,
      })),
    }));

  return {
    version: 1,
    fromYear: years[0].year,
    toYear: years[years.length - 1].year,
    totalCount: books.length,
    undatedCount: completedBooks.length - dated.length,
    years,
    rereads,
    authors,
    books,
  };
};
