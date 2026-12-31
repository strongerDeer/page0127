import { unstable_cache } from 'next/cache';

import { createAnonClient } from '@/shared/config/supabase/anon';
import { STORIES_CACHE_TAG } from '@/shared/lib/cache/cacheTags';

import { type StoryRow, toStorySummary } from '@/entities/story/model/toStory';

import 'server-only';

// 홈은 본문이나 전체 인물 목록 없이 최신 공개 글 세 건만 읽는다.
const columns =
  'id,slug,book_id,book_title,book_author,title,description,rating,map_image,map_cards,cover_image,cover_position,published_at,updated_at';

export const getHomeStories = unstable_cache(
  async () => {
    const db = createAnonClient();
    const read = (fields: string) =>
      db
        .from('stories')
        .select(fields)
        .eq('is_published', true)
        .order('published_at', { ascending: false, nullsFirst: false })
        .order('slug')
        .limit(3);
    let rows = await read(columns + ',kind');
    // 분류 칸이 없는 이전 데이터에서는 toStorySummary의 기존 분류 규칙을 쓴다.
    if (
      rows.error?.code === '42703' &&
      rows.error.message.includes('stories.kind')
    )
      rows = await read(columns);
    if (rows.error) throw new Error(rows.error.message);
    return ((rows.data ?? []) as unknown as StoryRow[]).map(toStorySummary);
  },
  ['home-stories-v1'],
  { revalidate: 3600, tags: [STORIES_CACHE_TAG] }
);
