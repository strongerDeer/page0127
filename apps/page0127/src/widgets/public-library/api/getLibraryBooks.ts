import { createClient } from '@/shared/config/supabase/server';

import { LIBRARY_BOOK_COLUMNS } from '../model/libraryBookColumns';

import type { Book } from '@/entities/book';

import 'server-only';

/**
 * Supabase API 가 한 번에 돌려주는 최대 행 수(max_rows). 넘으면 **에러 없이 잘린다.**
 * 그래서 이 크기씩 끊어서 끝까지 받는다.
 */
const BOOKS_PAGE_SIZE = 1000;

/**
 * 서재 책 목록 조회 — 소유자면 전체(공개+보관), 방문자면 공개된 것만(publicOnly)
 *
 * 공개 서재(`/[username]`)와 자라는 서재 미리보기(`/library/preview`)가 같이 쓴다.
 * 공개 범위 규칙이 두 곳으로 갈라지면 한쪽만 고쳐져 어긋나므로 여기 하나만 둔다
 * (2026-12-07, 공개 서재 page.tsx 에서 옮김).
 *
 * 예전에는 한 번에 받았다. 1,000권을 넘는 서재는 1,001권째부터 책장·통계·달력에서
 * 말없이 빠졌다(2026-11-20 1만 권 실험에서 발견). 지금은 1,000권씩 이어 받는다.
 *
 * 정렬에 id 를 덧붙이는 이유: 같은 완독일 책이 여러 권이면 순서가 매번 달라질 수 있고,
 * 그러면 쪽 경계에서 같은 책이 두 번 오거나 한 권이 빠진다. 끝까지 같은 순서여야 나눠 받을 수 있다.
 */
export const getLibraryBooks = async (
  userId: string,
  publicOnly: boolean
): Promise<Book[]> => {
  const supabase = await createClient();
  const books: Book[] = [];

  for (let from = 0; ; from += BOOKS_PAGE_SIZE) {
    let query = supabase
      .from('books')
      // 화면이 안 쓰는 칸은 빼서 받는다 — Book 의 일부지만 서재 화면에선 Book 으로 다룬다
      .select(LIBRARY_BOOK_COLUMNS)
      .eq('user_id', userId)
      // Postgres 는 DESC 면 NULL 을 맨 앞에 둔다 → 날짜 모르는 책은 뒤로(NULLS LAST).
      // 화면 순서는 DashboardBookList 가 compareCompleted 로 다시 세운다
      .order('completed_date', { ascending: false, nullsFirst: false })
      .order('id', { ascending: true })
      .range(from, from + BOOKS_PAGE_SIZE - 1);

    if (publicOnly) {
      query = query.eq('is_public', true);
    }

    const { data, error } = await query;

    if (error) {
      console.error('책 목록 조회 실패:', error.message);
      // 일부만 받은 채로 그리면 "책이 사라졌다"처럼 보인다 — 전부 아니면 빈 목록
      return [];
    }

    books.push(...((data ?? []) as unknown as Book[]));
    if (!data || data.length < BOOKS_PAGE_SIZE) return books;
  }
};
