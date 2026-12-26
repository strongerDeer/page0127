import { unstable_cache } from 'next/cache';

import { createAnonClient } from '@/shared/config/supabase/anon';
import {
  BOOKS_ALL_CACHE_TAG,
  STORIES_CACHE_TAG,
} from '@/shared/lib/cache/cacheTags';

import { catalogVisibilityFilter } from './catalogVisibility';

import type { GlobalBook } from '../types';

import 'server-only';

// 공개 글에 연결된 승인 도서만. 한 책에 여러 글이 있으면 최근 글로 연결한다.
export const getStoryBooks = unstable_cache(
  async () => {
    const { data, error } = await createAnonClient()
      .from('stories')
      .select('slug,global_books!inner(*)')
      .eq('is_published', true)
      .eq('global_books.review_status', 'approved')
      .or(catalogVisibilityFilter(null), { referencedTable: 'global_books' })
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('slug')
      .limit(500);
    if (error) throw new Error(error.message);
    const entries = new Map<string, { book: GlobalBook; slug: string }>();
    for (const row of data ?? []) {
      const book = row.global_books as unknown as GlobalBook;
      if (book?.id && !entries.has(book.id))
        entries.set(book.id, { book, slug: row.slug });
    }
    return Array.from(entries.values());
  },
  ['public-story-books'],
  { revalidate: false, tags: [BOOKS_ALL_CACHE_TAG, STORIES_CACHE_TAG] }
);
