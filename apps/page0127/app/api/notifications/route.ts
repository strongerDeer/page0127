import { NextRequest } from 'next/server';

import { getCurrentUser } from '../_helpers/auth';
import { readNotifications } from '../_helpers/readNotifications';
import { errorResponse, successResponse } from '../_helpers/response';

/**
 * GET /api/notifications
 * 알림 목록 조회 (프로필 정보 포함)
 *
 * Query Parameters:
 * - limit: 조회 개수 (기본 20)
 * - offset: 건너뛸 개수 (기본 0)
 * - is_read: 읽음 여부 필터 (선택)
 *
 * 학습 포인트:
 * - JOIN으로 actor 프로필 정보 함께 가져오기
 * - 정렬: 최신순 (created_at DESC)
 * - RLS 정책으로 본인의 알림만 조회 가능
 */
export async function GET(request: NextRequest) {
  try {
    // 인증 확인
    const { user, error: authError } = await getCurrentUser();
    if (authError) return authError;

    // Query Parameters 파싱
    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');
    const is_read = searchParams.get('is_read');

    const envelopeId = searchParams.get('envelope') || undefined;
    if (
      envelopeId &&
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(envelopeId)
    )
      return errorResponse('메시지 주소를 확인해 주세요.', 400);
    return successResponse(
      await readNotifications({
        userId: user!.id,
        limit,
        offset,
        envelopeId,
        is_read: is_read === null ? undefined : is_read === 'true',
      })
    );
  } catch {
    return errorResponse('알림 조회에 실패했어요.');
  }
}

// POST /api/notifications 핸들러는 제거됨.
// 이 엔드포인트는 실제로 호출되는 곳이 없었고(죽은 코드), 로그인 사용자가 남에게
// 가짜 알림을 만들 수 있는 공격 표면만 열어 두고 있었다.
// 정상 알림은 팔로우/댓글/좋아요 서버 라우트가 이벤트 발생 시점에 직접 생성한다
// (그쪽에서 actor_id=인증 사용자, 수신자=실제 리소스 소유자로 안전하게 처리).
