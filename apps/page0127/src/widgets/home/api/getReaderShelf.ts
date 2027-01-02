import { createClient } from '@/shared/config/supabase/server';

import { getLibraryTasteHistory } from '@/entities/taste-analysis/api/getPublicTasteHistory';
import { TASTE_ANALYSIS_MIN_BOOKS as goal } from '@/entities/taste-analysis/model/analysisGate';

import { pickCovers, type ReaderShelf } from '../model/reader';
import { getOfficialReaderShelf } from './getOfficialReaderShelf';

import 'server-only';

// 공개 화면에는 공개 완독 도서만 사용한다. 회원별 조회는 공유 캐시에 저장하지 않는다.
export async function getReaderShelf(
  memberId: string | null,
  guestRenderUntil?: number
): Promise<ReaderShelf | null> {
  if (!memberId) return getOfficialReaderShelf(guestRenderUntil);

  const db = await createClient();
  const books = () =>
    db.from('books').select('id,title,cover_image').eq('user_id', memberId);
  const [history, rated, reading, toRate, latest] = await Promise.all([
    getLibraryTasteHistory(memberId),
    books()
      .eq('status', 'completed')
      .not('rating', 'is', null)
      .order('completed_date', { ascending: false, nullsFirst: false })
      .limit(goal),
    books()
      .eq('status', 'reading')
      .order('created_at', { ascending: false })
      .limit(goal),
    books()
      .eq('status', 'completed')
      .is('rating', null)
      .order('created_at', { ascending: false })
      .limit(goal),
    books().order('created_at', { ascending: false }).limit(goal),
  ]);
  if ([rated, reading, toRate, latest].some(({ error }) => error)) return null;
  const completed = rated.data ?? [];
  return {
    books: pickCovers(
      [],
      [
        ...completed,
        ...(toRate.data ?? []),
        ...(reading.data ?? []),
        ...(latest.data ?? []),
      ]
    ),
    rated: completed.length,
    hasBooks: !!latest.data?.length,
    reading: reading.data?.[0] ?? null,
    toRate: toRate.data?.[0] ?? null,
    result: history[0] ?? null,
  };
}
