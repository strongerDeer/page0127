import { cache } from 'react';

import { createAnonClient } from '@/shared/config/supabase/anon';

/**
 * 목차 — 리더 기록에 서점 정보로 들어온 값 하나. 길어서 위 조회와 나눠 한 행만 받는다.
 */
export const getPublicBookToc = cache(
  async (isbn: string): Promise<string | null> => {
    const { data, error } = await createAnonClient()
      .from('books')
      .select('toc')
      .eq('isbn', isbn)
      .eq('is_public', true)
      .not('toc', 'is', null)
      .neq('toc', '')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      console.warn(`[books/info] 목차 조회 실패: ${error.message}`);
      return null;
    }
    return data?.toc?.trim() || null;
  }
);
