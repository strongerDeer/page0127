import { cache } from 'react';

import { createAnonClient } from '@/shared/config/supabase/anon';
import { createClient } from '@/shared/config/supabase/server';

import { getTasteTestResult } from '../model/results';

import 'server-only';

export type PublicTasteTestBadge = { slug: string; name: string };

/**
 * 서재 주인이 공개로 둔 성향 테스트 결과 중 가장 최근 하나(HJ 12/3 "내 서재에 최근 결과 하나").
 * 기본은 비공개라 대부분 null. 실패해도 null — 칩만 안 보이고 서재는 그대로.
 * RPC만 공개 유형을 돌려준다. 쿠키나 공용 캐시에 결과를 저장하지 않는다.
 */
export const getPublicTasteTestResult = cache(
  async (userId: string, privateLibrary = false): Promise<PublicTasteTestBadge | null> => {
    const supabase = privateLibrary ? await createClient() : createAnonClient();
    const { data, error } = await supabase
      .rpc('get_public_taste_test_badge', { p_user_id: userId })
      .maybeSingle<{ type_slug: string }>();
    if (error) {
      console.error('공개 성향 테스트 결과 조회 실패:', error.message);
      return null;
    }
    const result = data ? getTasteTestResult(data.type_slug) : null;
    return result ? { slug: result.slug, name: result.name } : null;
  }
);
