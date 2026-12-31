import { createClient } from '@/shared/config/supabase/server';

import { getProfileByUsername } from '@/entities/profile/api/getProfileByUsername';
import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';
import {
  getLibraryTasteHistory,
  getPublicTasteHistory,
} from '@/entities/taste-analysis/api/getPublicTasteHistory';
import { TASTE_ANALYSIS_MIN_BOOKS as goal } from '@/entities/taste-analysis/model/analysisGate';

import { pickCovers, type ReaderShelf } from '../model/reader';

import type { PublicTasteHistoryItem } from '@/entities/taste-analysis/types';

import 'server-only';

// 공개 화면에는 공개 완독 도서만 사용한다. 회원별 조회는 공유 캐시에 저장하지 않는다.
export async function getReaderShelf(
  memberId: string | null
): Promise<ReaderShelf | null> {
  const id = memberId ?? (await getProfileByUsername(OFFICIAL_USERNAME))?.id;
  if (!id) return null;
  const db = await createClient();
  const columns = 'id,title,cover_image';
  const books = () => {
    const query = db.from('books').select(columns).eq('user_id', id);
    return memberId ? query : query.eq('is_public', true);
  };
  const [history, rated, reading, toRate, latest] = await Promise.all([
    memberId ? getLibraryTasteHistory(id) : getPublicTasteHistory(id),
    books()
      .eq('status', 'completed')
      .not('rating', 'is', null)
      .order('completed_date', { ascending: false, nullsFirst: false })
      .limit(goal),
    memberId
      ? books()
          .eq('status', 'reading')
          .order('created_at', { ascending: false })
          .limit(goal)
      : null,
    memberId
      ? books()
          .eq('status', 'completed')
          .is('rating', null)
          .order('created_at', { ascending: false })
          .limit(goal)
      : null,
    memberId
      ? books().order('created_at', { ascending: false }).limit(goal)
      : null,
  ]);
  if ([rated, reading, toRate, latest].some((r) => r?.error)) return null;
  const result: PublicTasteHistoryItem | null = history[0] ?? null;
  const evidence = (result?.evidence ?? []).map((b) => ({
    id: b.book_id,
    title: b.title,
    cover_image: b.cover_image,
  }));
  const completed = rated.data ?? [];
  const covers = pickCovers(memberId ? [] : evidence, [
    ...completed,
    ...(toRate?.data ?? []),
    ...(reading?.data ?? []),
    ...(latest?.data ?? []),
  ]);
  return {
    books: covers,
    rated: completed.length,
    hasBooks: !!latest?.data?.length,
    reading: reading?.data?.[0] ?? null,
    toRate: toRate?.data?.[0] ?? null,
    result,
  };
}
