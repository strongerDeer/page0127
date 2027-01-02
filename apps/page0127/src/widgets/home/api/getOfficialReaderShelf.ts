import { unstable_cache } from 'next/cache';

import { createAnonClient } from '@/shared/config/supabase/anon';
import {
  BOOKS_ALL_CACHE_TAG,
  OFFICIAL_HOME_SHELF_CACHE_TAG,
} from '@/shared/lib/cache/cacheTags';

import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';
import { TASTE_ANALYSIS_MIN_BOOKS as goal } from '@/entities/taste-analysis/model/analysisGate';

import { pickCovers } from '../model/reader';

import type { ReaderShelf } from '../model/reader';
import type { PublicTasteHistoryItem } from '@/entities/taste-analysis/types';

import 'server-only';

const REVALIDATE_SECONDS = 60;
const MAX_AGE_MS = 5 * 60 * 1000;

const load = async (): Promise<ReaderShelf | null> => {
  const db = createAnonClient();
  const { data: profile, error: profileError } = await db
    .from('profiles')
    .select('id,is_demo')
    .eq('username', OFFICIAL_USERNAME)
    .maybeSingle();
  if (profileError) throw new Error(profileError.message);
  if (!profile || profile.is_demo) return null;

  const id = profile.id as string;
  // 이 RPC는 anon 호출에서 현재 공개된 근거 책만 반환한다.
  const [rated, history] = await Promise.all([
    db
      .from('books')
      .select('id,title,cover_image')
      .eq('user_id', id)
      .eq('is_public', true)
      .eq('status', 'completed')
      .not('rating', 'is', null)
      .order('completed_date', { ascending: false, nullsFirst: false })
      .limit(goal),
    db
      .rpc('get_public_taste_history', { p_user_id: id }, { get: true })
      .limit(1),
  ]);
  const error = rated.error ?? history.error;
  if (error) throw new Error(error.message);
  const completed = rated.data ?? [];
  const latest =
    (history.data?.[0] as PublicTasteHistoryItem | undefined) ?? null;
  return {
    books: pickCovers(
      (latest?.evidence ?? []).map(({ book_id, title, cover_image }) => ({
        id: book_id,
        title,
        cover_image,
      })),
      completed
    ),
    rated: completed.length,
    hasBooks: completed.length > 0,
    reading: null,
    toRate: null,
    result: latest
      ? {
          personality_type: latest.personality_type,
          headline: latest.headline,
          created_at: latest.created_at,
        }
      : null,
  };
};

const readCachedShelf = unstable_cache(
  async () => ({ shelf: await load(), loadedAt: Date.now() }),
  ['home-official-public-shelf'],
  {
    revalidate: REVALIDATE_SECONDS,
    tags: [BOOKS_ALL_CACHE_TAG, OFFICIAL_HOME_SHELF_CACHE_TAG],
  }
);

export const getOfficialReaderShelf = async (
  renderUntil?: number
): Promise<ReaderShelf | null> => {
  const { loadedAt, shelf } = await readCachedShelf();
  // 재사용하는 화면은 해당 렌더 구간이 끝날 때까지 공개 데이터의 최대 나이가 5분을 넘지 않아야 한다.
  const lastShownAt = Math.max(Date.now(), renderUntil ?? 0);
  return lastShownAt - loadedAt <= MAX_AGE_MS ? shelf : null;
};
