import { createAnonClient } from '@/shared/config/supabase/anon';

import { toShelfBookKey } from '../model/shelfCounts';
import { COVER_LIMIT } from './getPublicShelfSummary';

import type { PublicShelfBook } from './getPublicShelfSummary';
import type { SupabaseClient } from '@supabase/supabase-js';

type PublicReadingBook = Pick<
  PublicShelfBook,
  'id' | 'isbn' | 'title' | 'cover_image'
>;

/**
 * 완독 책이 없는 서재 이미지에 넣을 공개 읽는 중 책. 표지가 없는 책도 제목을 그린다.
 */
export const getPublicReadingBooks = async (
  userId: string,
  /**
   * 조회에 쓸 클라이언트. 기본은 익명 — 체험 계정 본인만 자기 세션으로 부른다
   * (체험 책은 RLS 로 본인에게만 보여서 익명으로는 0권이 된다. is_public 조건은 그대로다)
   */
  client?: SupabaseClient
): Promise<PublicReadingBook[]> => {
  const { data, error } = await (client ?? createAnonClient())
    .from('books')
    .select('id, isbn, title, cover_image')
    .eq('user_id', userId)
    .eq('status', 'reading')
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(COVER_LIMIT * 2);

  if (error) {
    console.error('읽는 중 책 조회 실패:', error.message);
    return [];
  }

  const books = new Map<string, PublicReadingBook>();
  for (const book of data ?? []) {
    const key = toShelfBookKey(book);
    if (!books.has(key)) books.set(key, book);
    if (books.size === COVER_LIMIT) break;
  }
  return [...books.values()];
};
