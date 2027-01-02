import { fetchAll } from '@/shared/api/fetchAll';

import type { BookQuote } from '../model/types';
import type { SupabaseClient } from '@supabase/supabase-js';

/** 서재 한 번의 조회로 문장 노트, 읽는 중 문장 수, 달력 집계를 함께 채운다. */
export const getShelfQuotes = (client: SupabaseClient, userId: string) =>
  fetchAll<BookQuote>(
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
