'use client';

/**
 * NotificationPage 컴포넌트
 * 알림 전체 목록 페이지
 *
 * 학습 포인트:
 * - 무한 스크롤
 * - 읽음/읽지 않음 필터
 * - 전체 읽음 처리
 */

import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  SegmentedControl,
  SegmentedControlItem,
  StatePanel,
} from '@repo/ui';
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { MoreHorizontal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { apiClient } from '@/shared/api/client';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { useLocalStorage } from '@/shared/lib/hooks/useLocalStorage';
import { BookLoading } from '@/shared/ui/BookLoading';
import { QueryErrorState } from '@/shared/ui/QueryErrorState';

import {
  notificationHref,
  notificationKeys,
  type NotificationType,
  type NotificationWithActor,
  useDeleteNotification,
  useMarkAllAsRead,
  useMarkAsRead,
  useUnreadCount,
} from '@/entities/notification';

import {
  type BulkRequest,
  MAX_BULK_SELECTION,
} from '@/features/bulk-management/model/types';
import { useBulkAction } from '@/features/bulk-management/model/useBulkAction';
import { BulkConfirmDialog } from '@/features/bulk-management/ui/BulkConfirmDialog';
import { SelectionBar } from '@/features/bulk-management/ui/SelectionBar';
import { PushPromptCard } from '@/features/push';

import { LiveReadingEnvelopeDialog } from './LiveReadingEnvelopeDialog';
import { NotificationItem } from './NotificationItem';

/** 이 알림이 목록에 있을 때만 "폰으로도 받기"를 묻는다 — 받을 이유가 분명한 것들 */
const PERSONAL_NOTICE_TYPES: readonly NotificationType[] = [
  'on_this_day',
  'story_map_ready',
  'story_published',
  'dormant_story',
];

export const NotificationPage = ({
  initialEnvelopeId,
  firstPage,
  userId,
}: {
  firstPage?: NotificationWithActor[];
  userId: string;
  initialEnvelopeId?: string;
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmation, setConfirmation] = useState<BulkRequest | null>(null);
  const bulk = useBulkAction('notifications');
  const chooseDelete = (action: 'delete_read' | 'delete_selected') => {
    bulk.clearError();
    setConfirmation({
      requestId: crypto.randomUUID(),
      action,
      ids: action === 'delete_selected' ? [...selected] : [],
      ...(action === 'delete_read' ? { before: new Date().toISOString() } : {}),
    });
  };
  const confirmDelete = async () => {
    if (!confirmation) return;
    const result = await bulk.run(confirmation);
    if (!result) return;
    setConfirmation(null);
    setSelected(new Set());
    setSelecting(false);
    toast.success(`${result.count}개 알림을 삭제했어요.`);
    // Offset pagination restarts after deletions; dropdown and badge refresh too.
    await queryClient.resetQueries({
      queryKey: [...notificationKeys.all, 'infinite'],
    });
    await queryClient.invalidateQueries({ queryKey: notificationKeys.all });
  };
  const toggleSelection = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else if (next.size < MAX_BULK_SELECTION) next.add(id);
      return next;
    });
  const { data: unreadCount } = useUnreadCount(userId);
  const observerRef = useRef<HTMLDivElement>(null);
  const [envelope, setEnvelope] = useState<NotificationWithActor | null>(null);
  const [dismissedInitial, setDismissedInitial] = useState(false);
  const initialEnvelope = useQuery({
    queryKey: ['notification-envelope', userId, initialEnvelopeId],
    queryFn: async () =>
      (
        await apiClient.get<NotificationWithActor[]>(
          `/notifications?envelope=${initialEnvelopeId}`
        )
      ).data[0] ?? null,
    enabled: Boolean(initialEnvelopeId),
  });
  const selectedEnvelope =
    envelope ??
    (!dismissedInitial && initialEnvelope.data?.type === 'reading_nudge'
      ? initialEnvelope.data
      : null);
  const closeEnvelope = () => {
    setEnvelope(null);
    setDismissedInitial(true);
  };
  // 마지막 선택 필터 복원 — useLocalStorage로 SSR 안전하게 처리
  const [filter, setFilter] = useLocalStorage<'all' | 'unread'>(
    'notification-filter',
    'all'
  );

  const markAsReadMutation = useMarkAsRead();
  const markAllAsReadMutation = useMarkAllAsRead();
  const deleteNotificationMutation = useDeleteNotification();

  // 무한 스크롤 쿼리
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    isFetchNextPageError,
    isFetching,
    refetch,
  } = useInfiniteQuery({
    queryKey: [...notificationKeys.infinite(filter), userId],
    queryFn: async ({ pageParam = 0 }) => {
      const params = new URLSearchParams({
        limit: '20',
        offset: String(pageParam),
      });

      if (filter === 'unread') {
        params.append('is_read', 'false');
      }

      const { data } = await apiClient.get<NotificationWithActor[]>(
        `/notifications?${params.toString()}`
      );
      return data;
    },
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < 20) return undefined;
      return allPages.flat().length;
    },
    initialPageParam: 0,
    // 서버는 전체 탭만 제공한다. 저장된 읽지 않음 필터는 별도 키로 조회한다.
    initialData:
      filter === 'all' && firstPage
        ? { pages: [firstPage], pageParams: [0] }
        : undefined,
    staleTime: filter === 'all' && firstPage ? 15000 : 0,
  });

  // useEffectEvent: 교차 시점 콜백을 분리한다.
  // fetchNextPage·isFetchingNextPage를 deps에 두면 값이 바뀔 때마다 observer가
  // 재생성된다. effect event로 빼면 최신 값을 읽으면서도 재생성을 막는다.
  const onIntersect = useEffectEvent(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) {
      fetchNextPage();
    }
  });

  // Intersection Observer로 무한 스크롤 구현
  // deps에 hasNextPage만 남긴 이유: 트리거 엘리먼트가 {hasNextPage && ...}로
  // 조건부 렌더되므로, 등장/사라짐에 맞춰 observer를 다시 연결해야 한다.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) onIntersect();
      },
      { threshold: 0.1 }
    );

    if (observerRef.current) {
      observer.observe(observerRef.current);
    }

    return () => observer.disconnect();
  }, [hasNextPage]);

  const handleNotificationClick = async (
    notification: NotificationWithActor
  ) => {
    trackEvent('notification_click', {
      kind: notification.type,
      location: 'page',
    });
    // 읽지 않은 알림이면 읽음 처리
    // 읽음 처리는 기다리지 않는다 — 실패해도(오프라인·체험 계정) 이동은 해야 한다.
    // mutate 는 실패를 onError(토스트·캐시 되돌리기)로만 알리고 throw 하지 않는다.
    // (예전 mutateAsync 는 실패하면 여기서 멈춰 이동을 안 했고, 아무도 catch 하지 않아
    //  "처리 안 된 Promise 거절"로 Sentry 에 올라갔다 — 2026-11-26)
    if (!notification.is_read) {
      markAsReadMutation.mutate(notification.id);
    }

    // 알림 타입별 페이지 이동 — 갈 곳은 notificationHref 한 곳에서 정한다(푸시 클릭과 공유)
    const href = notificationHref(notification, notification.actor.username);
    if (href) router.push(href);
  };

  // 실패는 각 훅의 onError 가 토스트로 알린다 — 여기서 기다릴 이유가 없다
  const handleMarkAllAsRead = () => {
    markAllAsReadMutation.mutate();
  };

  const handleDelete = (notificationId: string) => {
    deleteNotificationMutation.mutate(notificationId);
  };

  const handleMarkAsReadSingle = (notificationId: string) => {
    markAsReadMutation.mutate(notificationId);
  };

  if (isLoading) {
    return (
      <BookLoading label='알림을 불러오는 중…' className='py-12' delayed />
    );
  }

  const notifications = data?.pages.flat() || [];
  const hasUnread =
    (unreadCount?.count ?? 0) > 0 || notifications.some((n) => !n.is_read);
  // 폰으로 받을 이유가 생긴 순간에만 묻는다(HJ 2026-12-05) — 나만을 위한 알림이 와 있을 때
  const hasPersonalNotice = notifications.some((n) =>
    PERSONAL_NOTICE_TYPES.includes(n.type)
  );

  return (
    <div className='space-y-4'>
      {/* 배너를 여기저기 붙이지 않는다 — N년 전 오늘·책 이야기 알림을 앱 안에서 본 순간에만 */}
      {hasPersonalNotice && <PushPromptCard />}
      {initialEnvelopeId && initialEnvelope.isError && (
        <QueryErrorState
          message='메시지를 불러오지 못했어요.'
          onRetry={() => void initialEnvelope.refetch()}
          isRetrying={initialEnvelope.isFetching}
        />
      )}
      {initialEnvelopeId &&
        initialEnvelope.isSuccess &&
        !initialEnvelope.data && (
          <p role='status' className='text-sm text-text-subtle'>
            삭제되었거나 볼 수 없는 메시지예요.
          </p>
        )}
      {/* 필터 및 액션 */}
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <SegmentedControl aria-label='알림 필터'>
          <SegmentedControlItem
            aria-pressed={filter === 'all'}
            onClick={() => {
              setSelected(new Set());
              setFilter('all');
            }}
          >
            전체
          </SegmentedControlItem>
          <SegmentedControlItem
            aria-pressed={filter === 'unread'}
            onClick={() => {
              setSelected(new Set());
              setFilter('unread');
            }}
          >
            읽지 않음
          </SegmentedControlItem>
        </SegmentedControl>

        <div className='flex items-center gap-2'>
          <Button
            variant='outline'
            size='sm'
            disabled={bulk.pending || !notifications.length}
            onClick={() => {
              setSelecting((value) => !value);
              setSelected(new Set());
            }}
          >
            {selecting ? '완료' : '선택'}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant='ghost'
                size='icon-sm'
                aria-label='알림 더보기'
                disabled={bulk.pending}
              >
                <MoreHorizontal aria-hidden='true' />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuItem
                disabled={!hasUnread || markAllAsReadMutation.isPending}
                onSelect={() => void handleMarkAllAsRead()}
              >
                모두 읽음
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => chooseDelete('delete_read')}>
                읽은 알림 모두 삭제
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {selecting && (
        <SelectionBar
          label='알림 선택 관리'
          toggleAllLabel='모두 선택'
          countLabel={`${selected.size}개 선택`}
          selectedCount={selected.size}
          selectableCount={Math.min(notifications.length, MAX_BULK_SELECTION)}
          toggleAllDisabled={bulk.pending}
          onToggleAll={() =>
            setSelected(
              selected.size >=
                Math.min(notifications.length, MAX_BULK_SELECTION)
                ? new Set()
                : new Set(
                    notifications
                      .slice(0, MAX_BULK_SELECTION)
                      .map((item) => item.id)
                  )
            )
          }
          hint='지금 목록에 보이는 알림만 골라요. 한 번에 최대 500개까지예요.'
        >
          <Button
            size='sm'
            variant='destructive'
            className='flex-1 sm:flex-none'
            disabled={!selected.size || bulk.pending}
            onClick={() => chooseDelete('delete_selected')}
          >
            <Trash2 className='size-4' aria-hidden />
            삭제
          </Button>
        </SelectionBar>
      )}
      {/* 알림 목록 */}
      {isError && (
        <QueryErrorState
          message='알림을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
          onRetry={() =>
            void (isFetchNextPageError ? fetchNextPage() : refetch())
          }
          isRetrying={isFetching}
        />
      )}
      {notifications.length === 0 ? (
        !isError && (
          <StatePanel
            message={
              filter === 'unread'
                ? '읽지 않은 알림이 없어요'
                : '아직 알림이 없어요'
            }
          />
        )
      ) : (
        <div className='overflow-hidden rounded-2xl border border-line-soft bg-card'>
          {notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onClick={() =>
                notification.type === 'reading_nudge'
                  ? setEnvelope(notification)
                  : handleNotificationClick(notification)
              }
              onDelete={selecting ? undefined : handleDelete}
              onMarkAsRead={selecting ? undefined : handleMarkAsReadSingle}
              selection={
                selecting
                  ? {
                      checked: selected.has(notification.id),
                      onChange: () => toggleSelection(notification.id),
                      disabled: bulk.pending,
                    }
                  : undefined
              }
            />
          ))}

          {/* 무한 스크롤 트리거 */}
          {hasNextPage && (
            <div ref={observerRef} className='flex justify-center py-4'>
              {isFetchingNextPage && (
                <BookLoading label='알림을 더 불러오는 중…' delayed />
              )}
            </div>
          )}
        </div>
      )}
      <BulkConfirmDialog
        open={!!confirmation}
        title={
          confirmation?.action === 'delete_read'
            ? '읽은 알림을 모두 삭제할까요?'
            : `선택한 알림 ${confirmation?.ids.length ?? 0}개를 삭제할까요?`
        }
        description={
          confirmation?.action === 'delete_read'
            ? '불러오지 않은 읽은 알림도 삭제돼요. 읽지 않은 알림은 남아 있으며 삭제한 알림은 복구할 수 없어요.'
            : '선택한 알림만 삭제해요. 삭제한 알림은 복구할 수 없어요.'
        }
        actionLabel='삭제'
        destructive
        pending={bulk.pending}
        error={bulk.error}
        onClose={() => setConfirmation(null)}
        onConfirm={() => void confirmDelete()}
      />
      {selectedEnvelope && (
        <LiveReadingEnvelopeDialog
          key={selectedEnvelope.id}
          notification={selectedEnvelope}
          onClose={closeEnvelope}

          onRead={() =>
            selectedEnvelope.is_read
              ? undefined
              : markAsReadMutation.mutateAsync(selectedEnvelope.id)
          }
          onVisit={async (notification) => {
            await handleNotificationClick({ ...notification, is_read: true });
            closeEnvelope();
          }}
        />
      )}
    </div>
  );
};
