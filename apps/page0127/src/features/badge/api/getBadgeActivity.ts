import { cache } from 'react';

import { createClient } from '@/shared/config/supabase/server';

import type { BadgeActivity } from '../model/badges';

/**
 * RLS 원본을 열지 않고, 배지에 필요한 공개 근거만 조회한다.
 *
 * `{ get: true }` — rpc 는 기본이 POST 라 timeout.ts 의 db-timeout 재시도(GET·HEAD만)에서
 * 빠진다. 같은 순간 지연에도 일반 조회는 새 연결로 살아나고 이 조회만 실패해 Sentry
 * '해결했던 이슈 재발'이 반복됐다(12/4·12/6). 함수가 STABLE(읽기 전용)이라 GET 으로
 * 불러도 안전하다. 함수를 VOLATILE 로 바꾸면 GET 호출이 실패하니 함께 바꿀 것.
 */
export const getBadgeActivity = cache(
  async (userId: string): Promise<BadgeActivity | undefined> => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc(
      'get_public_badge_activity',
      { p_user_id: userId },
      { get: true }
    );
    if (error) {
      console.error('배지 활동 조회 실패:', error.message);
      return undefined;
    }
    return (data as BadgeActivity | null) ?? undefined;
  }
);
