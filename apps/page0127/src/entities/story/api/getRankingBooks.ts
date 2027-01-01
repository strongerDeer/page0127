import { unstable_cache } from 'next/cache';

import { createAnonClient } from '@/shared/config/supabase/anon';
import { BOOKS_ALL_CACHE_TAG } from '@/shared/lib/cache/cacheTags';

import { catalogVisibilityFilter } from '@/entities/book/api/catalogVisibility';

import { MAX_RANKING_ISBNS } from '../model/chartBlock';

import type { RankingBook } from '../model/chartBlock';

import 'server-only';

const loadRankingBooks = unstable_cache(
  async (isbns: string[]): Promise<RankingBook[]> => {
    const { data, error } = await createAnonClient()
      .from('global_books')
      .select('id,isbn,cover_image')
      .eq('review_status', 'approved')
      .or(catalogVisibilityFilter())
      .in('isbn', isbns);
    if (error) throw error;
    return data ?? [];
  },
  ['story-ranking-public-books'],
  { revalidate: 3600, tags: [BOOKS_ALL_CACHE_TAG] }
);

export const getRankingBooks = (isbns: string[]): Promise<RankingBook[]> =>
  isbns.length === 0
    ? Promise.resolve([])
    : loadRankingBooks(isbns.slice(0, MAX_RANKING_ISBNS));
