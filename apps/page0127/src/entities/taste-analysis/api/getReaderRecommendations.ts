import { fetchAll } from '@/shared/api/fetchAll';

import {
  groupRecommendationsByType,
  type RecommendationExclusion,
  withoutExcluded,
} from '../model/recommendations';
import { attachRecommendationHrefs } from './attachRecommendationHrefs';

import type { BookRecommendation } from '../types';
import type { SupabaseClient } from '@supabase/supabase-js';

import 'server-only';

// Apply preferences to every run, including history, before selecting the first three.
// Exclusions stay in the service and are never sent back to the model.
export async function getReaderRecommendations(
  client: SupabaseClient,
  userId: string,
  analysisId: string
) {
  const [{ data, error }, exclusions] = await Promise.all([
    client
      .from('book_recommendations')
      .select('*')
      .eq('taste_analysis_id', analysisId)
      .order('display_order'),
    fetchAll<RecommendationExclusion>(
      (from, to) =>
        client
          .from('taste_recommendation_exclusions')
          .select('id,isbn,title,author')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, to),
      '제외한 추천 조회'
    ),
  ]);
  const rows: BookRecommendation[] = data ?? [];
  const visible = exclusions && !error ? withoutExcluded(rows, exclusions) : [];
  return {
    recommendations: groupRecommendationsByType(
      await attachRecommendationHrefs(client, visible)
    ),
    exclusions: exclusions ?? [],
    recommendationsFailed: !!error || !exclusions,
  };
}
