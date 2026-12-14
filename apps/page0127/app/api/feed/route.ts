import { NextRequest } from 'next/server';

import { getCurrentUser } from '../_helpers/auth';
import { readActivityFeed } from '../_helpers/readActivityFeed';
import { errorResponse, successResponse } from '../_helpers/response';

/**
 * GET /api/feed?limit=20&offset=0
 * 팔로잉한 사용자들의 활동 피드 조회
 *
 * 학습 포인트:
 * - 페이지네이션 (limit, offset)
 * - JOIN 쿼리로 여러 테이블 데이터 조합
 * - 시간순 정렬 (최신순)
 */
export async function GET(request: NextRequest) {
  try {
    const { user, error: authError } = await getCurrentUser();
    if (authError) return authError;

    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');

    return successResponse(await readActivityFeed(user!.id, limit, offset));
  } catch (error) {
    console.error('피드 조회 에러:', error);
    return errorResponse('피드 조회에 실패했어요.');
  }
}
