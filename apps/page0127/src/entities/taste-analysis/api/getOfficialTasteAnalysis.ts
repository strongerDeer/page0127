import { cache } from 'react';

import { createAdminClient } from '@/shared/config/supabase/admin';

import { isOfficialUsername } from '@/entities/profile/model/officialLibrary';

import { groupRecommendationsByType } from '../model/recommendations';
import { attachRecommendationHrefs } from './attachRecommendationHrefs';

import type { TasteAnalysisWithRecommendations } from '../types';

import 'server-only';

/**
 * 공식 서재(/page0127)의 최신 취향 분석 전문 — 방문자에게 보여 주려고 읽는다(2026-12-05 HJ A안).
 *
 * 왜 service_role 인가: taste_analyses 는 RLS 로 본인만 읽는다. 방문자 세션으로는 0행이 온다.
 * 공개 RPC(get_public_taste_history)는 설명 전문을 일부러 빼는데, 다른 사람 분석엔 숨긴 책 제목이
 * 섞일 수 있어서다. 공식 계정은 운영자가 관리하니 그 걱정이 없다 → 이 계정 하나만 예외.
 *
 * 마스터 키라 범위를 코드로 좁힌다:
 * 1. 아이디가 정확히 'page0127' 일 때만 — 이 아이디는 DB 트리거가 운영자만 붙이게 막는다.
 * 2. 그 프로필의 user_id 한 명, 최신 1건만 읽는다.
 * 3. 화면에 쓰는 칸만 돌려준다(필요한 행 외엔 꺼내지 않는다).
 *
 * 분석이 없거나 조회가 실패하면 null — 페이지가 404 로 처리한다.
 */
export const getOfficialTasteAnalysis = cache(
  async (profile: {
    id: string;
    username: string | null;
  }): Promise<TasteAnalysisWithRecommendations | null> => {
    if (!isOfficialUsername(profile.username)) return null;

    const admin = createAdminClient();
    const { data: analysis, error } = await admin
      .from('taste_analyses')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('공식 서재 취향 분석 조회 실패:', error.message);
      return null;
    }
    if (!analysis) return null;

    const { data: recommendations, error: recError } = await admin
      .from('book_recommendations')
      .select('*')
      .eq('taste_analysis_id', analysis.id)
      .order('recommendation_type')
      .order('display_order');

    if (recError) {
      // 추천이 없어도 분석 본문은 보여 준다
      console.error('공식 서재 추천 책 조회 실패:', recError.message);
    }

    return {
      ...analysis,
      recommendations: groupRecommendationsByType(
        await attachRecommendationHrefs(admin, recommendations)
      ),
    } as TasteAnalysisWithRecommendations;
  }
);
