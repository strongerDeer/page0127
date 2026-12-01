import { unstable_cache } from 'next/cache';

import { createAnonClient } from '@/shared/config/supabase/anon';

import { themeToCover } from '../lib/mapSlides';
import { COVER_THEME_COLUMNS } from '../types';

import type { CoverThemeRow, HeroCover } from '../types';

import 'server-only';

/** 어드민에서 표지를 바꿀 때 지우는 캐시 태그 (features/admin-banners/api/coverActions.ts) */
export const COVER_THEMES_CACHE_TAG = 'cover-themes';

/**
 * 지금 게시 중인 표지 하나 — 실패하면 던진다(캐시에 "표지 없음"이 5분 굳지 않게).
 *
 * 기간 판정은 RLS(`anyone can read published cover themes`)가 조회 시각의 now() 로 한다.
 * 여러 개가 겹치면 시작이 가장 늦은 것 — 늘 켜 둔 표지 위에 크리스마스처럼 좁은 기념일이 덮인다.
 * 쿠키 없는 anon 클라이언트라 모든 방문자가 같은 결과를 쓴다(표지는 대상 구분이 없다).
 */
const loadPublishedCover = async (): Promise<CoverThemeRow | null> => {
  const { data, error } = await createAnonClient()
    .from('cover_themes')
    .select(COVER_THEME_COLUMNS)
    .eq('is_active', true)
    .order('starts_at', { ascending: false, nullsFirst: false })
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as CoverThemeRow | null) ?? null;
};

/** 띠지와 같은 5분 캐시(getActiveHeroSlides) — 예약 시작·종료가 최대 5분 늦게 반영된다 */
const cachedPublishedCover = unstable_cache(
  loadPublishedCover,
  ['cover-themes', 'published'],
  { revalidate: 300, tags: [COVER_THEMES_CACHE_TAG] }
);

/**
 * 홈 앞표지. 게시 중인 표지가 없거나 조회에 실패하면 기본 표지 — 표지는 늘 그려야 한다.
 * ⚠️ 캐시 조회라 Suspense 안이 아니라 셸 전에(page 에서) 읽는다(getActiveHeroSlides 주석).
 */
export async function getActiveCover(): Promise<HeroCover> {
  try {
    return themeToCover(await cachedPublishedCover());
  } catch (error) {
    console.error(
      '[cover] 표지 조회 실패:',
      error instanceof Error ? error.message : error
    );
    return { style: 'default' };
  }
}
