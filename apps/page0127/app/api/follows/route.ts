import { NextRequest } from 'next/server';

import { createAdminClient } from '@/shared/config/supabase/admin';

import { getCurrentUser, getSupabaseClient } from '../_helpers/auth';
import { schedulePush } from '../_helpers/push';
import { errorResponse, successResponse } from '../_helpers/response';

/**
 * POST /api/follows
 * 팔로우하기
 *
 * 학습 포인트:
 * - 인증된 사용자만 팔로우 가능
 * - Supabase RLS 정책으로 보안 보장
 * - UNIQUE 제약조건으로 중복 팔로우 방지
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await getSupabaseClient();
    const body = await request.json();
    const { following_id } = body;

    // 인증 확인
    const { user, error: authError } = await getCurrentUser();
    if (authError) return authError;

    if (typeof following_id !== 'string' || following_id === user!.id) {
      return errorResponse('팔로우할 회원을 확인해 주세요.', 400);
    }
    const { data: status, error } = await supabase.rpc('request_library_follow', {
      p_owner: following_id,
    });
    if (error) return errorResponse('팔로우를 처리하지 못했어요.', 400);
    if (status === 'requested') return successResponse({ status }, 202);
    if (status === 'following') return successResponse({ status });
    if (status !== 'followed') return errorResponse('팔로우를 처리하지 못했어요.');

    // 알림 생성 (팔로우 알림)
    const notification = {
      user_id: following_id, // 팔로우 당한 사람
      type: 'follow',
      actor_id: user!.id, // 팔로우한 사람
    } as const;
    // 알림은 서버만 만든다(service_role) — 위에서 실제로 팔로우·댓글·좋아요가 저장된 뒤에만 온다.
    // 사용자 키로 쓰게 두면 REST 를 직접 불러 아무에게나 가짜 알림을 무제한 넣을 수 있다.
    const { error: notifyError } = await createAdminClient()
      .from('notifications')
      .insert(notification);
    // 종 아이콘에 들어간 알림만 푸시로도 보낸다 (응답 뒤에 돈다)
    if (!notifyError) schedulePush([notification]);

    return successResponse({ status: 'following' }, 201);
  } catch {
    return errorResponse('팔로우에 실패했어요.');
  }
}
