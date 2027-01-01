import { fetchAll } from '@/shared/api/fetchAll';

import type { DailySentence } from '../model/types';
import type { SupabaseClient } from '@supabase/supabase-js';

type SentenceCols = Omit<DailySentence, 'draw_date' | 'sentence_id'> & {
  id: string;
};
type QuoteCols = {
  id: string;
  text: string;
  page: number | null;
  isbn: string;
  created_at: string;
};
type DrawRow = {
  draw_date: string;
  sentence: SentenceCols | null;
  quote: QuoteCols | null;
};
type BookCols = {
  isbn: string;
  title: string;
  author: string | null;
  cover_image: string | null;
};

const fromSentence = (draw_date: string, s: SentenceCols): DailySentence => ({
  draw_date,
  sentence_id: s.id,
  text: s.text,
  book_title: s.book_title,
  author: s.author,
  translator: s.translator,
  page: s.page,
  isbn: s.isbn,
  cover_image: s.cover_image,
  theme: s.theme ?? null,
  source: 'daily',
  written_at: null,
});

/** 내 문장 날 — 책 정보는 draw_daily_sentence() 와 같은 순서(내 서재 → 전체 도서 → 기본 이름) */
const fromQuote = (
  draw_date: string,
  q: QuoteCols,
  book: BookCols | undefined
): DailySentence => ({
  draw_date,
  sentence_id: q.id,
  text: q.text,
  book_title: book?.title ?? '내 서재의 책',
  author: book?.author ?? null,
  translator: null,
  page: q.page,
  isbn: q.isbn,
  cover_image: book?.cover_image ?? null,
  theme: null,
  source: 'mine',
  written_at: q.created_at,
});

/**
 * 내 문장 날의 책 제목·저자·표지 — book_quotes 는 books 와 FK 가 없어(계정+ISBN 에 건다) 따로 읽는다.
 * 재독이면 같은 ISBN 이 여러 줄이라 최신 줄을 쓰고, 서재에서 뺀 책이면 전체 도서에서 찾는다.
 */
const getQuoteBooks = async (
  client: SupabaseClient,
  userId: string,
  isbns: string[]
): Promise<Map<string, BookCols>> => {
  const books = new Map<string, BookCols>();
  if (isbns.length === 0) return books;

  const [mine, global] = await Promise.all([
    client
      .from('books')
      .select('isbn, title, author, cover_image')
      .eq('user_id', userId)
      .in('isbn', isbns)
      .order('created_at', { ascending: false })
      .returns<BookCols[]>(),
    client
      .from('global_books')
      .select('isbn, title, author, cover_image')
      .in('isbn', isbns)
      .returns<BookCols[]>(),
  ]);
  // 전체 도서를 먼저 깔고 내 서재 책으로 덮는다(최신 줄이 먼저 오므로 처음 본 것만)
  for (const b of global.data ?? []) books.set(b.isbn, b);
  const seen = new Set<string>();
  for (const b of mine.data ?? []) {
    if (seen.has(b.isbn)) continue;
    seen.add(b.isbn);
    books.set(b.isbn, b);
  }
  return books;
};

/**
 * 내가 뽑은 오늘의 문장 전부 — 서재 카드(오늘 것)와 캘린더 당근(나머지)이 같이 쓴다.
 *
 * 하루 한 줄이라 1년에 많아야 365줄이다. 달마다 다시 부르지 않고 한 번에 내려준다.
 * RLS 가 내 기록·내가 뽑은 문장·내 책 문장만 열어 준다. 실패하면 빈 배열 — 곁들이는 칸이라 서재를 막지 않는다.
 *
 * 평소 문장(daily_sentences)과 내 문장(book_quotes) 둘 다 left join 이다 — 한쪽을 !inner 로 걸면
 * 다른 쪽 날이 통째로 빠져 캘린더 당근이 사라진다. 내 문장을 삭제한 날(둘 다 null)은 보여 줄 글이 없어 뺀다.
 *
 * 클라이언트를 인자로 받는 이유: next/headers 를 끌어오지 않아 index 를 어디서든 import 할 수 있게.
 */
export const getDailySentences = async (
  client: SupabaseClient,
  userId: string,
  range?: { from: string; to: string }
): Promise<DailySentence[]> => {
  const rows = await fetchAll<DrawRow>((from, to) => {
    const query = client
      .from('sentence_draws')
      .select(
        'draw_date, sentence:daily_sentences(id, text, book_title, author, translator, page, isbn, cover_image, theme), quote:book_quotes(id, text, page, isbn, created_at)'
      )
      .eq('user_id', userId);
    return (
      range
        ? query.gte('draw_date', range.from).lte('draw_date', range.to)
        : query
    )
      .order('draw_date', { ascending: false })
      .range(from, to)
      .returns<DrawRow[]>();
  }, '오늘의 문장 기록');
  if (!rows) return [];
  const quoteIsbns = [
    ...new Set(rows.flatMap((r) => (r.quote ? [r.quote.isbn] : []))),
  ];
  const books = await getQuoteBooks(client, userId, quoteIsbns);

  return rows.flatMap((r) => {
    if (r.sentence) return [fromSentence(r.draw_date, r.sentence)];
    if (r.quote)
      return [fromQuote(r.draw_date, r.quote, books.get(r.quote.isbn))];
    return [];
  });
};

/** 펼칠 문장이 하나라도 있는가 — 없으면 서재에 진입점을 그리지 않는다 */
export const hasDailySentences = async (
  client: SupabaseClient
): Promise<boolean> => {
  const { data, error } = await client.rpc('has_daily_sentences');
  if (error) {
    console.error('오늘의 문장 풀 확인 실패:', error.message);
    return false;
  }
  return data === true;
};
