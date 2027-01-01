import { cache } from 'react';

import { createClient } from '@/shared/config/supabase/server';

import { fillEvidenceProviderIds } from '../model/fillEvidenceProviderIds';

import type { PublicTasteHistoryItem } from '../types';

// 서재는 이미 읽은 책 목록에서 최신 표지를 찾는다. 홈은 근거 없이 요약만 받는다.
export const getLibraryTasteHistory = cache(
  async (
    userId: string,
    withEvidence = false
  ): Promise<PublicTasteHistoryItem[]> => {
    const supabase = await createClient();
    const columns =
      'id,personality_type,created_at,analyzed_books_count,liked_topics,headline';
    const query = supabase.rpc(
      'get_public_taste_history',
      { p_user_id: userId },
      { get: true }
    );
    const { data, error } = await (withEvidence
      ? query.select(`${columns},evidence`)
      : query.select(columns));
    if (error) {
      console.error('서재 취향 이력 조회 실패:', error.message);
      return [];
    }
    return (data ?? []) as PublicTasteHistoryItem[];
  }
);

/**
 * 서재 주인의 취향 이력(최신순 최대 10건) — 방문자도 볼 수 있는 칸만.
 *
 * taste_analyses 테이블은 RLS 로 본인만 읽을 수 있다. 공개해도 되는 칸만 돌려주는
 * get_public_taste_history(SECURITY DEFINER) 를 부른다.
 * 실패하면 빈 배열: 취향 카드만 사라지고 서재는 그대로 보인다.
 *
 * 서재 머리말과 메타데이터는 getLibraryTasteHistory를 공유한다.
 *
 * `{ get: true }` — rpc 기본 POST 는 db-timeout 재시도(GET·HEAD만)에서 빠진다.
 * 함수가 STABLE 이라 GET 으로 보내 재시도를 받는다(getBadgeActivity 와 같은 이유).
 */
export const getPublicTasteHistory = cache(
  async (userId: string): Promise<PublicTasteHistoryItem[]> => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc(
      'get_public_taste_history',
      { p_user_id: userId },
      { get: true }
    );

    if (error) {
      console.error('취향 이력 조회 실패:', error.message);
      return [];
    }
    const items = (data as PublicTasteHistoryItem[] | null) ?? [];

    // 옛 분석의 근거 책 표지를 YES24 작은 사본으로 — 번호를 못 찾아도 화면은 그대로
    return fillEvidenceProviderIds(items, async (bookIds) => {
      const { data: rows, error: lookupError } = await supabase
        .from('books')
        .select('id, provider_item_id')
        .in('id', bookIds);
      if (lookupError) {
        console.error('근거 책 상품번호 조회 실패:', lookupError.message);
        return new Map();
      }
      return new Map(
        (rows ?? []).map((row) => [
          row.id as string,
          row.provider_item_id as string | null,
        ])
      );
    });
  }
);
