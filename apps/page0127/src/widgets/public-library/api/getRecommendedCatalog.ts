import { unstable_cache } from 'next/cache';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { createAnonClient } from '@/shared/config/supabase/anon';

import { catalogVisibilityFilter } from '@/entities/book/api/catalogVisibility';
import { prepareShelfSpines } from '@/entities/book/api/prepareShelfSpines';

import {
  buildRecommendationPlan,
  buildRecommendedShelf,
} from '../model/recommendedShelf';

import type {
  RecommendationSnapshot,
  RecommendedCatalogBook,
} from '../model/recommendedShelf';

import 'server-only';

const readCachedCatalog = unstable_cache(
  async (ids: string[], isbns: string[]): Promise<RecommendedCatalogBook[]> => {
    const targets = [
      ...(ids.length ? ['id.in.(' + ids.join(',') + ')'] : []),
      ...(isbns.length ? ['isbn.in.(' + isbns.join(',') + ')'] : []),
    ];
    if (targets.length === 0) return [];
    const { data } = await createAnonClient()
      .from('global_books')
      .select(
        'id,isbn,author,category,cover_image,spine_image,provider_item_id,source,page_count,width_mm,height_mm,thickness_mm'
      )
      .or(targets.join(','))
      .eq('review_status', 'approved')
      .or(catalogVisibilityFilter())
      .throwOnError();
    return data;
  },
  ['official-recommended-catalog'],
  { revalidate: 3600 }
);

export const readRecommendationSnapshot =
  async (): Promise<RecommendationSnapshot> => {
    const { data } = await createAdminClient()
      .rpc('get_official_recommendation_snapshot')
      .abortSignal(AbortSignal.timeout(5000))
      .throwOnError();
    const snapshot: unknown = data;
    if (
      !snapshot ||
      typeof snapshot !== 'object' ||
      !('revision' in snapshot) ||
      !Number.isInteger(snapshot.revision) ||
      !('edits' in snapshot) ||
      !snapshot.edits ||
      typeof snapshot.edits !== 'object' ||
      !('wishlist' in snapshot) ||
      !Array.isArray(snapshot.wishlist)
    ) {
      throw new Error('추천 서재 설정을 읽지 못했습니다.');
    }
    return snapshot as RecommendationSnapshot;
  };

export const loadRecommendationShelf = async () => {
  try {
    const { edits, revision, wishlist } = await readRecommendationSnapshot();
    const plan = buildRecommendationPlan(wishlist, edits);
    const ids = [
      ...new Set(
        plan.flatMap(({ editions }) =>
          (editions ?? []).map(({ catalogId }) => catalogId)
        )
      ),
    ].sort();
    const isbns = [
      ...new Set(plan.flatMap(({ yes24 }) => (yes24 ? [yes24.isbn] : []))),
    ].sort();
    const entries = readCachedCatalog(ids, isbns)
      .catch((error) => {
        console.warn('추천 서재 공개 도서 조회 실패:', error);
        return null;
      })
      .then(async (catalog) => {
        const shelf = buildRecommendedShelf(catalog, wishlist, plan);
        await prepareShelfSpines(shelf.flatMap((e) => [e, ...e.editions]));
        return shelf;
      });
    return {
      count: plan.length,
      revision,
      entries,
      sharedIds: plan
        .filter(({ shareCover }) => shareCover)
        .map(({ id }) => id),
    };
  } catch (error) {
    console.warn('공식 추천 목록 조회 실패:', error);
    return null;
  }
};
