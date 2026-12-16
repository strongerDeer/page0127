import { unstable_cache } from 'next/cache';

import { createAnonClient } from '@/shared/config/supabase/anon';

import { catalogVisibilityFilter } from '@/entities/book/api/catalogVisibility';

import { recommendedBooks } from '../model/recommendedBooks';
import { distinctWishlistRecommendations } from '../model/recommendedShelf';

import type {
  RecommendedCatalogBook,
  WishlistRecommendation,
} from '../model/recommendedShelf';

import 'server-only';

const catalogIds = recommendedBooks.flatMap(({ editions }) =>
  (editions ?? []).map(({ catalogId }) => catalogId)
);

const readCachedCatalog = unstable_cache(
  async (ids: string[]): Promise<RecommendedCatalogBook[]> => {
    if (ids.length === 0) return [];
    const { data, error } = await createAnonClient()
      .from('global_books')
      .select(
        'id,author,category,cover_image,spine_image,provider_item_id,source,width_mm,height_mm,thickness_mm'
      )
      .in('id', ids)
      .eq('review_status', 'approved')
      .or(catalogVisibilityFilter());
    if (error) throw new Error(error.message);
    return data;
  },
  ['official-recommended-catalog'],
  { revalidate: 3600 }
);

export const getRecommendedCatalog = async () => {
  try {
    return await readCachedCatalog(catalogIds);
  } catch (error) {
    console.warn('추천 서재 공개 도서 조회 실패:', error);
    return null;
  }
};

export const getWishlistRecommendations = async () => {
  try {
    const { data } = await createAnonClient()
      .rpc('get_official_wishlist_recommendations')
      .returns<WishlistRecommendation[]>()
      .throwOnError();
    return Array.isArray(data) ? distinctWishlistRecommendations(data) : [];
  } catch (error) {
    console.warn('공식 서재 위시리스트 추천 조회 실패:', error);
    return [];
  }
};
