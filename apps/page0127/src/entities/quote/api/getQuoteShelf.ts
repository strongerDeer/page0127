import { fetchAll } from '@/shared/api/fetchAll';

import { groupQuotesByBook } from '../model/quoteShelf';

import type { QuoteShelfBook, QuoteShelfGroup } from '../model/quoteShelf';
import type { BookQuote } from '../model/types';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * 문장 서랍 "내가 적은 문장" — 내 문장 전부를 책별로 묶어서.
 *
 * 문장은 (user_id, isbn) 에 걸려 있고 books.id 를 모른다(회독마다 기록이 따로라서).
 * 그래서 두 번 묻는다: 문장 전부 → 그 ISBN 들의 내 책 기록(제목·표지·상세 링크용).
 * RLS 가 두 테이블 모두 본인 행만 열어 주지만 user_id 도 직접 건다.
 *
 */
export const getQuoteShelf = async (
  client: SupabaseClient,
  userId: string
): Promise<QuoteShelfGroup[] | null> => {
  const quotes = await fetchAll<BookQuote>(
    (from, to) =>
      client
        .from('book_quotes')
        .select(
          'id, isbn, text, page, created_at, source_draw_date, note_memo, underline_days'
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: true })
        .order('id')
        .range(from, to),
    '내 문장'
  );
  if (!quotes) return null;
  if (!quotes.length) return [];
  const books = await fetchAll<QuoteShelfBook>(
    (from, to) =>
      client
        .from('books')
        .select('id, isbn, title, author, cover_image, created_at')
        .eq('user_id', userId)
        .order('id')
        .range(from, to),
    '문장 노트 책 정보'
  );
  if (!books) return null;
  return groupQuotesByBook(quotes, books ?? []);
};
