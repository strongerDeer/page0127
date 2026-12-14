'use client';

import { Button } from '@repo/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react';

import { toastApiError } from '@/shared/api/demoReadOnly';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { activityKeys } from '@/entities/activity';
import { bookLikeApi } from '@/entities/like';

import type { Activity } from '@/entities/activity';
import type { InfiniteData, QueryKey } from '@tanstack/react-query';

type BookRecordLikeButtonProps = {
  bookId: string;
  count: number;
  isLiked: boolean;
};

// 낙관적 업데이트 실패 시 되돌릴 이전 캐시 스냅샷
type LikeContext = {
  previousFeeds: [QueryKey, InfiniteData<Activity[]> | undefined][];
};

/**
 * 책 단위 좋아요 버튼
 *
 * 학습 포인트:
 * - controlled 컴포넌트: count/isLiked 를 props 로만 받아 React Query 캐시가 단일 출처다.
 * - 피드는 useInfiniteQuery 라 캐시가 페이지 배열이다. 낙관적 업데이트는 그 안에서
 *   **같은 책의 카드 전부**를 뒤집어야 한다 — 한 책이 여러 페이지에 걸쳐 있을 수 있다.
 */
export const BookRecordLikeButton = ({
  bookId,
  count,
  isLiked,
}: BookRecordLikeButtonProps) => {
  const queryClient = useQueryClient();

  const likeMutation = useMutation({
    mutationFn: async (currentlyLiked: boolean) => {
      if (currentlyLiked) await bookLikeApi.removeLike(bookId);
      else await bookLikeApi.addLike(bookId);
    },
    onMutate: async (currentlyLiked: boolean): Promise<LikeContext> => {
      // 진행 중이던 refetch 응답이 낙관적 값을 덮어쓰지 않게 취소한다
      await queryClient.cancelQueries({ queryKey: activityKeys.feeds() });

      const previousFeeds = queryClient.getQueriesData<
        InfiniteData<Activity[]>
      >({ queryKey: activityKeys.feeds() });

      queryClient.setQueriesData<InfiniteData<Activity[]>>(
        { queryKey: activityKeys.feeds() },
        (old) =>
          old && {
            ...old,
            pages: old.pages.map((page) =>
              page.map((item) =>
                item.book?.id === bookId
                  ? {
                      ...item,
                      likes: {
                        count: item.likes.count + (currentlyLiked ? -1 : 1),
                        isLiked: !currentlyLiked,
                      },
                    }
                  : item
              )
            ),
          }
      );

      return { previousFeeds };
    },
    // 누른 쪽만 센다 — 좋아요 취소는 세지 않는다
    onSuccess: (_data, currentlyLiked) => {
      if (!currentlyLiked) trackEvent('like_add');
    },
    onError: (error, _vars, context) => {
      if (context?.previousFeeds) {
        for (const [key, data] of context.previousFeeds)
          queryClient.setQueryData(key, data);
      }
      toastApiError(error, '좋아요에 실패했어요.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: activityKeys.feeds() });
    },
  });

  return (
    <Button
      variant='ghost'
      size='sm'
      className='gap-2'
      onClick={() => likeMutation.mutate(isLiked)}
      disabled={likeMutation.isPending}
      aria-pressed={isLiked}
    >
      {/* 이름은 "좋아요 3"처럼 보이는 숫자를 포함해야 한다(label-content-name-mismatch).
          눌린 상태는 aria-pressed 가 알려 주므로 이름은 그대로 둔다. */}
      <Heart
        aria-hidden
        className={`h-4 w-4 ${isLiked ? 'fill-red-500 text-red-500' : ''}`}
      />
      <span className='sr-only'>좋아요</span>
      <span className='text-sm text-muted-foreground'>{count}</span>
    </Button>
  );
};
