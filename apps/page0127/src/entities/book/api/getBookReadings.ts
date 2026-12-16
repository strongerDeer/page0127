import { createClient } from '@/shared/config/supabase/server';

import { numberReadings } from '../model/numberReadings';

import type { Book } from '../types';

type ReadingRow = Pick<
  Book,
  | 'id'
  | 'isbn'
  | 'status'
  | 'completed_date'
  | 'completed_year'
  | 'created_at'
  | 'rating'
  | 'is_life_book'
  | 'one_line_review'
  | 'is_public'
>;

export type BookReading = ReadingRow & { reading_number: number };

const PAGE_SIZE = 500;

/** 각 판본의 전체 이력에서 번호를 매긴다. 방문자에게는 공개된 기록만 센다. */
export const getNumberedBookReadings = async (
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  isbns: readonly string[],
  includePrivate: boolean
): Promise<BookReading[]> => {
  if (isbns.length === 0) return [];

  const byIsbn = new Map<string, ReadingRow[]>();
  let afterId: string | undefined;

  while (true) {
    let query = supabase
      .from('books')
      .select(
        'id, isbn, status, completed_date, completed_year, created_at, rating, is_life_book, one_line_review, is_public'
      )
      .eq('user_id', userId)
      .in('isbn', isbns);
    if (!includePrivate) query = query.eq('is_public', true);
    if (afterId) query = query.gt('id', afterId);

    const { data, error } = await query.order('id').limit(PAGE_SIZE);
    if (error) throw error;

    for (const row of data) {
      const group = byIsbn.get(row.isbn);
      if (group) group.push(row);
      else byIsbn.set(row.isbn, [row]);
    }

    if (data.length < PAGE_SIZE) break;
    afterId = data[data.length - 1].id;
  }

  return [...byIsbn.values()].flatMap((rows) => numberReadings(rows));
};

/** 같은 판본의 상세 화면에 표시할 회독 기록 */
export const getBookReadings = async (
  userId: string,
  isbn: string | null,
  includePrivate: boolean
): Promise<BookReading[]> => {
  if (!isbn) return [];

  try {
    return await getNumberedBookReadings(
      await createClient(),
      userId,
      [isbn],
      includePrivate
    );
  } catch (error) {
    console.error('회독 기록 조회 실패:', error);
    return [];
  }
};
