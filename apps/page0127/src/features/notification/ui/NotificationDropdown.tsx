'use client';

/**
 * NotificationDropdown 컴포넌트
 * 헤더의 알림 아이콘 및 드롭다운
 *
 * 학습 포인트:
 * - Popover로 드롭다운 UI 구현
 * - 읽지 않은 알림 개수 뱃지 표시
 * - Supabase Realtime WebSocket으로 즉시 업데이트 (폴링 제거)
 */

import { useState } from 'react';

import { useRouter } from 'next/navigation';

import { Button } from '@repo/ui';
import { Popover, PopoverContent, PopoverTrigger } from '@repo/ui';
import { Bell } from 'lucide-react';

import {
  notificationHref,
  type NotificationWithActor,
  useAppBadge,
  useMarkAsRead,
  useNotificationRealtime,
  useUnreadCount,
} from '@/entities/notification';

import { LiveReadingEnvelopeDialog } from './LiveReadingEnvelopeDialog';
import { NotificationList } from './NotificationList';

type NotificationDropdownProps = {
  userId: string;
};

export const NotificationDropdown = ({ userId }: NotificationDropdownProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [envelope, setEnvelope] = useState<NotificationWithActor | null>(null);
  const markAsRead = useMarkAsRead();
  const router = useRouter();
  const { data: unreadCount } = useUnreadCount(userId);

  // Supabase Realtime 구독 — notifications 테이블 변경 시 자동으로 캐시 무효화
  useNotificationRealtime(userId);
  // 설치한 앱의 아이콘 숫자도 같은 값으로 맞춘다
  useAppBadge(unreadCount?.count);

  return (
    <>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          {/*
          아이콘만 있는 버튼이라 이름을 직접 준다 — 스크린리더는 종 그림을 읽지 못한다.
          이 버튼은 GNB 에 있어 **로그인한 사람이 보는 모든 화면**에 나온다.

          읽지 않은 개수를 이름에 넣는다. 뱃지 숫자는 눈으로만 보이는 정보라,
          이름이 "알림" 뿐이면 새 알림이 있는지 소리로는 알 수 없다.
        */}
          <Button
            variant='ghost'
            size='icon-md'
            className='relative max-lg:size-[44px] max-lg:rounded-full max-lg:text-text-subtle'
            aria-label={
              unreadCount && unreadCount.count > 0
                ? `알림, 읽지 않음 ${unreadCount.count}건`
                : '알림'
            }
          >
            <Bell strokeWidth={1.8} className='size-5' />
            {/* 읽지 않은 알림 뱃지 — 이름에 이미 개수가 들어가므로 중복해 읽지 않게 숨긴다 */}
            {unreadCount && unreadCount.count > 0 && (
              <span
                aria-hidden='true'
                className='absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-xs font-bold text-white'
              >
                {unreadCount.count > 99 ? '99+' : unreadCount.count}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        {/* 모바일(390px)에선 w-96 이 화면보다 넓어 왼쪽 끝에 붙었다 → 화면 폭 - 양옆 16px 로 줄이고 가장자리와 16px 띄운다 */}
        <PopoverContent
          className='w-[calc(100vw-2rem)] max-w-96 p-0'
          align='end'
          collisionPadding={16}
        >
          <NotificationList
            userId={userId}
            onClose={() => setIsOpen(false)}
            onOpenEnvelope={setEnvelope}
          />
        </PopoverContent>
      </Popover>
      {envelope && (
        <LiveReadingEnvelopeDialog
          key={envelope.id}
          notification={envelope}
          onClose={() => setEnvelope(null)}
          onRead={() =>
            envelope.is_read ? undefined : markAsRead.mutateAsync(envelope.id)
          }
          onVisit={(notification) => {
            const href = notificationHref(
              notification,
              notification.actor.username
            );
            if (href) router.push(href);
            setEnvelope(null);
          }}
        />
      )}
    </>
  );
};
