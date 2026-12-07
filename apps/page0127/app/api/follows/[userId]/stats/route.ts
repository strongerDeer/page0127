import { NextRequest } from 'next/server';

import { getFollowCounts } from '@/entities/follow/api/followCounts';

import { getSupabaseClient } from '../../../_helpers/auth';
import { errorResponse, successResponse } from '../../../_helpers/response';

/**
 * GET /api/follows/:userId/stats
 * 팔로우 통계 조회
 *
 * 학습 포인트:
 * - get_follow_counts 함수(SECURITY DEFINER)로 숫자만 조회 — 명단은 RLS 로 비공개
 * - 인증 불필요 (공개 정보)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const supabase = await getSupabaseClient();
    const { userId } = await params;

    const { data, error } = await getFollowCounts(supabase, userId);

    if (error || !data) {
      // 조회 실패 시에도 화면이 깨지지 않게 0으로 반환
      return successResponse({
        followers_count: 0,
        following_count: 0,
      });
    }

    return successResponse(data);
  } catch {
    return errorResponse('통계 조회에 실패했어요.');
  }
}
