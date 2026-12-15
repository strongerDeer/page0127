'use client';

import { useState } from 'react';

import { Button, cn } from '@repo/ui';
import { BellRing } from 'lucide-react';
import { toast } from 'sonner';

import { isDemoReadOnlyError } from '@/shared/api/demoReadOnly';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { useLocalStorage } from '@/shared/lib/hooks/useLocalStorage';

import { InstallGuideLink } from '@/features/pwa-install';

import { usePushSubscription } from '../api/usePushSubscription';

/** "나중에"를 누르면 이만큼은 다시 묻지 않는다 */
const SNOOZE_MS = 1000 * 60 * 60 * 24 * 14;
const SNOOZE_KEY = 'push-prompt-snoozed-at';

/**
 * 브라우저 알림 권한을 묻기 전에 우리 화면에서 먼저 묻는 카드(soft-ask).
 *
 * 왜 바로 Notification.requestPermission() 을 띄우지 않나:
 * 브라우저 권한 창은 사실상 한 번뿐이다. "차단"을 누르면 사이트가 다시 물을 수 없고
 * 사용자가 브라우저 설정에서 직접 풀어야 한다. 그래서 [켜기]를 누른 사람에게만 권한 창을 띄운다.
 *
 * 보여 주는 조건: 이 기기에서 켤 수 있고(available) · 아직 구독 전이고 · 최근에 "나중에"를 누르지 않음.
 * 아이폰 사파리 탭(needs-install)은 홈 화면에 추가해야 받을 수 있어서, 켜기 대신 설치 방법을 보여 준다.
 * 거부(denied)·미지원은 카드 대신 설정 화면 안내에 맡긴다.
 *
 * 어디서 띄울지는 부르는 쪽이 정한다 — 알림 화면은 N년 전 오늘·책 이야기 알림이 와 있을 때만(HJ 2026-12-05).
 */
export const PushPromptCard = ({
  className,
  context,
}: {
  className?: string;
  context?: 'map-request';
}) => {
  const { support, isSubscribed, isChecked, isPending, enable } =
    usePushSubscription();
  const [snoozedAt, setSnoozedAt] = useLocalStorage<number | null>(
    SNOOZE_KEY,
    null
  );

  // 렌더 중 Date.now() 는 순수하지 않다 — 화면을 연 시각을 한 번만 잡아 둔다
  const [openedAt] = useState(() => Date.now());
  const snoozed = snoozedAt !== null && openedAt - snoozedAt < SNOOZE_MS;
  const needsInstall = support === 'needs-install';
  if (
    (support !== 'available' && !needsInstall) ||
    (!needsInstall && !isChecked) ||
    isSubscribed ||
    snoozed
  ) {
    return null;
  }

  // 반드시 클릭 핸들러 안에서 권한을 묻는다 — iOS 는 사용자 동작 없이 물으면 거절한다
  const handleEnable = async () => {
    try {
      const result = await enable();
      trackEvent('push_enable', { place: 'prompt', result });
      if (result === 'ok') {
        toast.success('이제 이 기기로 알림을 보내 드릴게요.');
      } else {
        // 권한 창에서 차단·닫기 — 같은 기간 동안 다시 묻지 않는다
        setSnoozedAt(Date.now());
        toast.error(
          '알림이 허용되지 않았어요. 나중에 설정에서 다시 켤 수 있어요.'
        );
      }
    } catch (error) {
      // 체험 계정이면 인터셉터가 이미 안내했다 — 실패 문구를 겹치지 않는다
      if (isDemoReadOnlyError(error)) return;
      console.error('푸시 알림 설정 실패:', error);
      toast.error('푸시 알림 설정에 실패했어요. 잠시 후 다시 시도해 주세요.');
    }
  };

  return (
    <section
      aria-labelledby='push-prompt-title'
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sunken px-5 py-4',
        className
      )}
    >
      <div className='flex items-start gap-3'>
        <BellRing
          aria-hidden='true'
          className='mt-0.5 size-5 shrink-0 text-text-subtle'
        />
        <div>
          <h2
            id='push-prompt-title'
            className='text-sm font-medium text-text-strong'
          >
            {context === 'map-request'
              ? '완성 소식을 이 기기에서도 받을까요?'
              : '폰 알림으로도 받아 볼까요?'}
          </h2>
          <p className='mt-1 text-sm text-text-subtle'>
            {context === 'map-request'
              ? needsInstall
                ? '아이폰에서는 홈 화면에 추가한 뒤 알림을 켜 주세요.'
                : '알림을 켜면 인물관계도 완성 소식과 다른 page0127. 알림도 이 기기로 받아요.'
              : needsInstall
                ? '아이폰은 홈 화면에 추가하면 N년 전 오늘·책 이야기를 알림으로 받을 수 있어요.'
                : 'N년 전 오늘·책 이야기·책 메시지를 앱을 닫아 두어도 알려 드려요.'}
          </p>
        </div>
      </div>
      <div className='flex shrink-0 gap-2'>
        <Button
          type='button'
          variant='ghost'
          size='sm'
          disabled={isPending}
          onClick={() => setSnoozedAt(Date.now())}
        >
          나중에
        </Button>
        {needsInstall ? (
          <InstallGuideLink className='self-center px-2 text-sm' />
        ) : (
          <Button
            type='button'
            size='sm'
            disabled={isPending}
            onClick={() => void handleEnable()}
          >
            알림 켜기
          </Button>
        )}
      </div>
    </section>
  );
};
