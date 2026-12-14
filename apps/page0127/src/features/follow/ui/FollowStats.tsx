'use client';

import { type ReactNode, useEffect, useEffectEvent } from 'react';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Users } from 'lucide-react';

import { followBroadcast } from '@/shared/lib/broadcastChannel';

import { followKeys } from '@/entities/follow/model/queryKeys';

import type { FollowStats as FollowStatsData } from '@/entities/follow';

/**
 * 팔로우 통계 표시 컴포넌트
 *
 * 학습 포인트:
 * - React Query로 통계 데이터 페칭
 * - BroadcastChannel로 다른 탭의 팔로우 이벤트 수신
 * - 실시간 통계 업데이트
 * - 숫자는 누구나 본다. 명단(onXxxClick)은 본인 서재에서만 넘긴다 — 없으면 글자로 그린다
 */
type FollowStatsProps = {
  userId: string;
  onFollowersClick?: () => void;
  onFollowingClick?: () => void;
  /** 서버가 페이지와 함께 읽어 온 숫자 — 있으면 첫 화면에 바로 그리고 따로 요청하지 않는다 */
  initialStats?: FollowStatsData;
};

export const FollowStats = ({
  userId,
  onFollowersClick,
  onFollowingClick,
  initialStats,
}: FollowStatsProps) => {
  const queryClient = useQueryClient();

  const { data: stats, isLoading } = useQuery({
    queryKey: followKeys.stats(userId),
    queryFn: async () => {
      const { followApi } = await import('@/entities/follow/api/followApi');
      return followApi.getFollowStats(userId);
    },
    // 서버 값으로 시작하면 staleTime(1분) 동안은 다시 묻지 않는다.
    // 다른 탭·이 탭에서 팔로우하면 아래 무효화로 바로 다시 받는다
    initialData: initialStats,
  });

  // useEffectEvent: 구독 콜백을 effect 밖으로 분리한다.
  // 콜백은 항상 최신 queryClient를 보지만 deps에는 포함되지 않으므로,
  // eslint-disable 주석 없이도 빈 deps([])가 정당해진다 (마운트 시 1회만 구독).
  const handleFollowEvent = useEffectEvent(() => {
    // 모든 팔로우 관련 쿼리 무효화 (최신 데이터 가져오기)
    queryClient.invalidateQueries({ queryKey: followKeys.all });
  });

  // BroadcastChannel 이벤트 구독 (다른 탭에서 팔로우/언팔로우 시 자동 업데이트)
  useEffect(() => {
    const unsubscribe = followBroadcast.onFollowEvent(handleFollowEvent);
    return unsubscribe;
  }, []);

  // 로딩 중에도 숫자 자리만 '–' 로 비운 같은 줄을 그린다.
  // 스피너(16px)에서 글자 줄(20px)로 바뀌면 그 아래 내용이 데이터 도착 순간 밀린다.
  const followers = isLoading ? '–' : stats?.followers_count || 0;
  const following = isLoading ? '–' : stats?.following_count || 0;

  return (
    <div
      className='flex items-center gap-4 text-sm'
      aria-busy={isLoading || undefined}
    >
      <StatItem onClick={onFollowersClick}>
        <Users className='h-4 w-4' />
        <span className='font-medium'>{followers}</span>
        <span className='text-text-body'>팔로워</span>
      </StatItem>

      <StatItem onClick={onFollowingClick}>
        <span className='font-medium'>{following}</span>
        <span className='text-text-body'>팔로잉</span>
      </StatItem>
    </div>
  );
};

/**
 * 누를 곳이 있을 때만 버튼으로 그린다.
 * 남의 서재처럼 명단을 볼 수 없는 곳에서 버튼을 두면, 눌러도 아무 일 없는 가짜 버튼이 되고
 * 스크린리더도 "버튼"이라고 읽어 준다 → 그냥 글자(span)로 둔다.
 */
const StatItem = ({
  onClick,
  children,
}: {
  onClick?: () => void;
  children: ReactNode;
}) =>
  onClick ? (
    <button
      type='button'
      onClick={onClick}
      className='flex items-center gap-1 transition-colors hover:text-primary'
    >
      {children}
    </button>
  ) : (
    <span className='flex items-center gap-1'>{children}</span>
  );
