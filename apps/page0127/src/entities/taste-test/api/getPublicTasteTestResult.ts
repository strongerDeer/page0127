import { cache } from 'react';

import { createClient } from '@/shared/config/supabase/server';

import { getTasteTestResult } from '../model/results';

import 'server-only';

export type PublicTasteTestBadge = { slug: string; name: string };

/**
 * 서재 주인이 공개로 둔 성향 테스트 결과 중 가장 최근 하나(HJ 12/3 "내 서재에 최근 결과 하나").
 * 기본은 비공개라 대부분 null. 실패해도 null — 칩만 안 보이고 서재는 그대로.
 * is_public 을 직접 걸어 주인 본인이 볼 때도 비공개 결과가 서재에 새지 않게 한다(본인 RLS 는 다 읽힌다).
 */
export const getPublicTasteTestResult = cache(
  async (userId: string): Promise<PublicTasteTestBadge | null> => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('taste_test_results')
      .select('type_slug')
      .eq('user_id', userId)
      .eq('is_public', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle<{ type_slug: string }>();
    if (error) {
      console.error('공개 성향 테스트 결과 조회 실패:', error.message);
      return null;
    }
    const result = data ? getTasteTestResult(data.type_slug) : null;
    return result ? { slug: result.slug, name: result.name } : null;
  }
);
