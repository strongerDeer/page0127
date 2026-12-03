import { unstable_cache } from 'next/cache';

import { createAnonClient } from '@/shared/config/supabase/anon';
import { toRenderableSrc } from '@/shared/lib/imageHost';

import { toCoverSource } from '@/entities/book';
import { TASTE_BOOKS } from '@/entities/taste-test';

import { type CoverRow, matchCoverRow } from '../model/matchCover';

import 'server-only';

export type TasteCover = { src: string | null; fallbackSrc: string | null };

/** "어린 왕자" → "%어린%왕자%" — 띄어쓰기 없는 판("어린왕자")도 잡는다. PostgREST or() 안 쉼표·괄호는 뺀다 */
const toTitlePattern = (title: string) =>
  `%${title.replace(/[,()]/g, ' ').trim().split(/\s+/).join('%')}%`;

/**
 * 테스트 책 표지 — 운영 global_books 에서 제목으로 한 번에 찾는다(HJ 가 직접 담아 둔다, 12/3).
 * 실패하면 던진다 — unstable_cache 는 던진 결과를 저장하지 않아 일시 오류가 1시간 굳지 않는다.
 * 쿠키 없는 anon 클라이언트: 모든 방문자에게 같은 결과(getShelfPicks 와 같은 이유).
 */
const loadCovers = async (): Promise<Record<string, TasteCover>> => {
  const filter = TASTE_BOOKS.map(
    (b) => `title.ilike.${toTitlePattern(b.title)}`
  ).join(',');
  const { data, error } = await createAnonClient()
    .from('global_books')
    .select('title, author, cover_image, provider_item_id')
    .or(filter)
    .limit(1000);
  if (error) throw new Error(error.message);

  const rows = (data as CoverRow[] | null) ?? [];
  const storage = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  return Object.fromEntries(
    TASTE_BOOKS.flatMap((book) => {
      const hit = matchCoverRow(book, rows);
      if (!hit) return [];
      const cover = toCoverSource({
        cover_image: toRenderableSrc(hit.cover_image, storage),
        provider_item_id: hit.provider_item_id,
      });
      return [[book.title, { src: cover.src, fallbackSrc: cover.fallbackSrc }]];
    })
  );
};

// 키에 책 제목을 넣는다 — 책을 바꿔 배포하면 그 즉시 새 캐시(picksCacheKey 와 같은 이유)
const cachedCovers = unstable_cache(
  loadCovers,
  ['taste-test', 'covers', TASTE_BOOKS.map((b) => b.title).join(',')],
  { revalidate: 3600 }
);

/** 표지가 없어도 테스트는 색 카드로 돌아가니 실패는 빈 표로 삼킨다 */
export const getTasteTestCovers = async (): Promise<
  Record<string, TasteCover>
> => {
  try {
    return await cachedCovers();
  } catch (error) {
    console.error(
      '[taste-test] 표지 조회 실패:',
      error instanceof Error ? error.message : error
    );
    return {};
  }
};
