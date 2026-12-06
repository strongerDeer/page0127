'use client';

import { useState } from 'react';

import { Button, cn } from '@repo/ui';
import { Link2, Share2 } from 'lucide-react';
import { toast } from 'sonner';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { buildShareUrl } from '../lib/shareUrl';

import type { ShareLocation } from '@/shared/lib/analytics/trackEvent';

type ShareButtonProps = {
  /**
   * 공유할 경로. 절대 URL 은 이 컴포넌트가 현재 origin 으로 만든다.
   * 함수를 넘기면 **누를 때마다** 불러서 경로를 정한다 — 무작위 값처럼 렌더 중에 만들면
   * 하이드레이션이 어긋나는 경로용(연말 응원 친구 몫 문장 ?g=, 2026-12-01).
   */
  path: string | (() => string);
  /** 네이티브 공유 시트에 뜨는 제목 */
  title: string;
  /** 어느 공유 버튼인지 — GA share_click 의 location(어드민이 기능별로 나눠 센다) */
  location: ShareLocation;
  /** 버튼에 보일 문구. 없으면 아이콘만 (아이콘 버튼) */
  label?: string;
  variant?: 'outline' | 'ghost';
  className?: string;
};

/**
 * 공유 버튼 — 네이티브 공유 시트가 있으면 그걸 쓰고, 없으면 주소를 복사한다.
 *
 * 왜 둘 다 필요한가:
 * navigator.share 는 모바일 브라우저에서 카톡·메시지로 바로 보낼 수 있는 경로다
 * (이 서비스에서 공유가 실제로 일어나는 곳). 다만 데스크톱 브라우저 상당수와
 * 비보안 컨텍스트에서는 없으므로, 그때는 기존 방식대로 주소를 복사한다.
 */
export const ShareButton = ({
  path,
  title,
  location,
  label,
  variant = 'outline',
  className,
}: ShareButtonProps) => {
  const [isSharing, setIsSharing] = useState(false);

  const handleShare = async () => {
    // 공유 시트가 열려 있는 동안 다시 호출하면 InvalidStateError 가 난다 — 경로를 새로 뽑기 전에 막는다
    if (isSharing) return;
    const sharePath = typeof path === 'function' ? path() : path;
    // origin 은 브라우저에서만 알 수 있다 — 서버 렌더 시점에는 window 가 없다
    const url = buildShareUrl(window.location.origin, sharePath);

    if (navigator.share) {
      setIsSharing(true);

      try {
        // text 는 넘기지 않는다 — 공유 시트에서 "복사"를 고르면 OS 가 text 와 url 을 한 줄로
        // 붙여 복사해서, 붙여 넣을 때 문구가 링크 앞에 딸려 온다. 카톡 등은 링크 미리보기(OG)로 충분하다
        await navigator.share({ title, url });
        // 성공한 뒤에만 센다 — 시트를 열었다 닫은 것은 공유가 아니다
        trackEvent('share_click', {
          method: 'native',
          path: sharePath,
          location,
        });
        return;
      } catch (error) {
        // 사용자가 공유 시트를 닫은 것은 실패가 아니다 — 아무 말도 하지 않는다
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        // 그 밖의 실패(권한 등)는 복사로 떨어진다
      } finally {
        setIsSharing(false);
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      trackEvent('share_click', { method: 'copy', path: sharePath, location });
      toast.success('주소를 복사했어요.');
    } catch {
      toast.error('주소를 복사하지 못했어요.');
    }
  };

  const Icon = label && variant !== 'ghost' ? Share2 : Link2;

  return (
    <Button
      type='button'
      variant={variant}
      size={label ? 'md' : 'icon-md'}
      className={cn('shadow-none', className)}
      onClick={handleShare}
      title={title}
    >
      {/* 아이콘만 있는 버튼은 스크린리더가 읽을 이름이 없다 */}
      {!label && <span className='sr-only'>{title}</span>}
      <Icon aria-hidden='true' className='h-4 w-4' />
      {label}
    </Button>
  );
};
