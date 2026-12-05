import { unstable_cache } from 'next/cache';

import { createAnonClient } from '@/shared/config/supabase/anon';

import { BOOK_EVENT_COLUMNS } from '../model/types';

import type { BookEventRow } from '../model/types';

import 'server-only';

/** 어드민에서 저장할 때 지우는 캐시 태그 (features/admin-book-calendar/api/bookEventActions.ts) */
export const BOOK_EVENTS_CACHE_TAG = 'book-events';

/** 많아야 수백 줄 — 그래도 끝없이 읽지 않게 막는다 */
const MAX_ROWS = 1000;

/**
 * 공개된 책 달력 항목 전부 — 실패하면 던진다(캐시에 "빈 목록"이 굳지 않게).
 * 날짜 판단은 하지 않는다. RLS 가 is_published 만 거르고, 오늘·이번 달은 model/bookCalendar.ts 가 정한다.
 */
const loadPublishedEvents = async (): Promise<BookEventRow[]> => {
  const { data, error } = await createAnonClient()
    .from('book_events')
    .select(BOOK_EVENT_COLUMNS)
    .eq('is_published', true)
    .order('starts_on', { ascending: true })
    .limit(MAX_ROWS);
  if (error) throw new Error(error.message);
  return (data as BookEventRow[] | null) ?? [];
};

/**
 * 1시간 캐시 — 어드민 저장 때 태그로 바로 지우니 길어도 된다.
 * 날짜가 넘어가는 건 캐시와 상관없다: 목록은 그대로고 "오늘"만 바뀌어 순수 함수가 다시 계산한다.
 */
const cachedPublishedEvents = unstable_cache(
  loadPublishedEvents,
  ['book-events', 'published', 'v1'],
  { revalidate: 3600, tags: [BOOK_EVENTS_CACHE_TAG] }
);

/** 화면용 — 조회에 실패하면 빈 목록(책 달력 한 줄이 없을 뿐, 오늘의 문장은 그대로 떠야 한다) */
export async function getPublishedBookEvents(): Promise<BookEventRow[]> {
  try {
    return await cachedPublishedEvents();
  } catch (error) {
    console.error(
      '[book-calendar] 목록 조회 실패:',
      error instanceof Error ? error.message : error
    );
    return [];
  }
}
