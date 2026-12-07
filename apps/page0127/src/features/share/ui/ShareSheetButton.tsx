'use client';

import { useEffect, useState } from 'react';

import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@repo/ui';
import { Download, Loader2, RotateCw, Share2 } from 'lucide-react';
import { toast } from 'sonner';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import {
  fetchShareImage,
  takeWarmedShareImage,
  warmShareImage,
} from '../lib/warmShareImage';
import { ShareButton } from './ShareButton';

import type { ShareLocation } from '@/shared/lib/analytics/trackEvent';
import type { ComponentProps, ReactNode } from 'react';

type ShareSheetButtonProps = {
  /** 공유할 페이지 경로. 링크 공유와 share_click 집계에 쓴다. */
  path?: string;
  /** 이미지 다운로드만 제공한다. path 는 집계에 사용한다. */
  downloadOnly?: boolean;
  /** 어느 공유 버튼인지 — GA share_click 의 location(어드민이 기능별로 나눠 센다) */
  location: ShareLocation;
  /** 공유 이미지를 그리는 경로 (같은 origin) */
  imagePath: string;
  /** 저장·공유될 이미지 파일 이름 */
  fileName: string;
  /** 공유되는 것의 제목 — 휴대폰 공유 시트·받는 쪽에 보인다 ("OO님의 서재") */
  title: string;
  /** 시트 제목·버튼 이름 ("서재 공유하기") */
  sheetTitle: string;
  /** 이미지를 그리는 동안의 문구 — 기본은 서재(책장) 문구 */
  loadingMessages?: LoadingMessages;
  /** 있으면 아이콘 옆에 글자를 붙인 버튼 — 없으면 아이콘만(헤더처럼 자리가 좁은 곳) */
  triggerLabel?: string;
  /** 글자 버튼의 모양을 바꿀 때 — 파란 무대 위 연말 응원 카드처럼 배경이 다른 곳 */
  triggerClassName?: string;
  /** 글자 버튼의 시각적 위계. 생략하면 prominent 에 따라 secondary 또는 outline. */
  triggerVariant?: ComponentProps<typeof Button>['variant'];
  /** true면 큰 글자 버튼으로 표시한다. */
  prominent?: boolean;
  /** true면 아이콘 버튼을 작은 고스트 버튼으로 — 문장 한 줄 옆의 수정·삭제 버튼과 나란히 설 때 */
  compact?: boolean;
  /** 공유 이미지의 용도나 내용에 대한 설명 */
  description?: string;
  /**
   * 버튼을 직접 그릴 때 — 오늘의 문장처럼 화면만의 버튼 모양(종이 위 알약)이 따로 있는 곳.
   * 받은 open 을 누를 때 부르면 같은 시트가 열린다. 주면 triggerLabel·prominent·compact 는 쓰지 않는다.
   */
  renderTrigger?: (open: () => void) => ReactNode;
  /**
   * 있으면 그림을 부르기 전에 여기서 버전을 받아 imagePath?v= 로 부른다 — 데이터가 바뀔 때만
   * 주소가 바뀌어 CDN 캐시를 오래 쓴다(warmShareImage resolveShareImageUrl).
   */
  versionPath?: string;
  /**
   * true 면 화면이 한가해질 때 이미지를 미리 받아 둔다 — 시트를 열 때 기다림이 준다(warmShareImage).
   * 서버가 한 번 더 그릴 수 있으니, 누를 가능성이 높은 곳(내 서재 주인)에만 켠다.
   */
  prefetchOnIdle?: boolean;
};

type LoadingMessages = {
  title: string;
  /** 처음 몇 초 */
  wait: string;
  /** SLOW_LOADING_MS 가 지나도 안 끝났을 때 */
  slow: string;
};

const SHELF_LOADING: LoadingMessages = {
  title: '서재 이미지를 그리고 있어요',
  wait: '책장을 펼치는 중…',
  slow: '책을 한 권씩 꽂는 중이에요. 조금만 기다려 주세요.',
};

/** 이보다 오래 걸리면 문구를 바꿔 "멈춘 게 아니다"를 알린다 */
const SLOW_LOADING_MS = 3000;

/**
 * 이미지를 그리는 동안의 자리 — 서버가 책등을 하나씩 받아 그려서 몇 초 걸린다.
 * 회색 칸만 깜빡이면 기다려도 되는지 알 수 없다. 무엇을 하는 중인지 말하고, 길어지면 말을 바꾼다.
 */
const ImageLoading = ({ messages }: { messages: LoadingMessages }) => {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_LOADING_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      role='status'
      className='flex h-full w-full flex-col items-center justify-center gap-3 bg-sunken px-4 text-center'
    >
      <Loader2
        aria-hidden='true'
        className='size-7 animate-spin text-primary motion-reduce:animate-none'
      />
      <p className='break-keep text-sm font-medium text-text-body'>
        {messages.title}
      </p>
      <p className='break-keep text-xs text-text-subtle'>
        {slow ? messages.slow : messages.wait}
      </p>
    </div>
  );
};

type ImageState =
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'error' };

const actionClassName =
  'h-11 min-w-0 gap-1.5 px-1.5 break-keep whitespace-normal has-[>svg]:px-1.5 max-[359px]:text-xs';

/** 시트를 열 때 미리보기와 다운로드에 쓸 이미지를 한 번 받아 둔다. */
export const ShareSheetButton = ({
  path,
  downloadOnly = false,
  location,
  imagePath,
  fileName,
  title,
  sheetTitle,
  loadingMessages = SHELF_LOADING,
  triggerLabel,
  triggerClassName,
  triggerVariant,
  prominent = false,
  compact = false,
  description = '스토리나 게시물에 올릴 수 있는 세로 이미지예요.',
  renderTrigger,
  versionPath,
  prefetchOnIdle = false,
}: ShareSheetButtonProps) => {
  const linkPath = downloadOnly ? undefined : path;
  const trackPath = path ?? imagePath;
  const TriggerIcon = downloadOnly ? Download : Share2;
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<ImageState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  const openSheet = () => {
    setImage({ status: 'loading' });
    setOpen(true);
  };

  // 첫 화면 그리기·데이터 받기를 방해하지 않게 브라우저가 한가할 때 시작한다
  useEffect(() => {
    if (!prefetchOnIdle) return;
    const warm = () => warmShareImage({ imagePath, versionPath });
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(warm, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(warm, 1500);
    return () => clearTimeout(timer);
  }, [prefetchOnIdle, imagePath, versionPath]);

  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    let objectUrl: string | null = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 열 때마다 새로 받는다(서재가 바뀌었을 수 있다)
    setImage({ status: 'loading' });

    // 미리 받아 둔 것(또는 받는 중인 것)이 있으면 이어받는다 — 서버가 두 번 그리지 않게
    (
      takeWarmedShareImage(imagePath) ??
      fetchShareImage({ imagePath, versionPath }, controller.signal)
    )
      .then((blob) => {
        if (controller.signal.aborted) return;

        objectUrl = URL.createObjectURL(blob);
        setImage({ status: 'ready', url: objectUrl });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error('공유 이미지 받기 실패:', error);
        setImage({ status: 'error' });
      });

    // 닫으면 받던 것을 멈추고, 만든 미리보기 주소를 돌려준다(메모리)
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, imagePath, versionPath, attempt]);

  const downloadImage = () => {
    if (image.status !== 'ready') return;
    try {
      const link = document.createElement('a');
      link.href = image.url;
      link.download = fileName;
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        link.remove();
      }
      trackEvent('share_click', {
        method: 'image_download',
        path: trackPath,
        location,
      });
      toast.success('이미지를 저장했어요.');
    } catch {
      toast.error('이미지를 저장하지 못했어요. 다시 시도해 주세요.');
    }
  };

  return (
    <>
      {renderTrigger ? (
        renderTrigger(openSheet)
      ) : triggerLabel ? (
        <Button
          type='button'
          aria-haspopup='dialog'
          variant={triggerVariant ?? (prominent ? 'secondary' : 'outline')}
          size={prominent ? 'lg' : 'sm'}
          className={cn('gap-1.5 shadow-none max-sm:h-11', triggerClassName)}
          onClick={openSheet}
        >
          <TriggerIcon
            aria-hidden='true'
            className={prominent ? 'size-4' : 'size-3.5'}
          />
          {triggerLabel}
        </Button>
      ) : (
        <Button
          type='button'
          aria-haspopup='dialog'
          variant={compact ? 'ghost' : 'outline'}
          size={compact ? 'icon-sm' : 'icon-md'}
          className='shadow-none max-sm:size-11'
          onClick={openSheet}
          title={sheetTitle}
        >
          {/* 아이콘만 있는 버튼은 스크린리더가 읽을 이름이 없다 */}
          <span className='sr-only'>{sheetTitle}</span>
          <TriggerIcon
            aria-hidden='true'
            className={compact ? 'size-3.5' : 'h-4 w-4'}
          />
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='max-h-[calc(100dvh-2rem)] gap-3 overflow-y-auto rounded-xl p-4 sm:max-w-sm sm:gap-4 sm:p-5'>
          <DialogHeader className='pr-7 text-left'>
            <DialogTitle>{sheetTitle}</DialogTitle>
            <DialogDescription className='break-keep'>
              {description}
            </DialogDescription>
          </DialogHeader>

          <div className='grid place-items-center rounded-lg bg-sunken p-3'>
            <div className='flex aspect-9/16 h-[min(48dvh,480px)] max-w-full items-center justify-center'>
              {image.status === 'ready' ? (
                // 받아 둔 blob 주소라 next/image 최적화를 거칠 수 없다
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image.url}
                  alt={`${title} 미리보기`}
                  className='h-full w-full animate-in object-contain fade-in duration-300 motion-reduce:animate-none'
                />
              ) : image.status === 'error' ? (
                <p
                  role='status'
                  className='break-keep text-center text-sm text-text-body'
                >
                  이미지를 만들지 못했어요.
                </p>
              ) : (
                <ImageLoading messages={loadingMessages} />
              )}
            </div>
          </div>

          <div className={cn('grid gap-2', linkPath && 'grid-cols-2')}>
            {image.status === 'error' ? (
              <Button
                type='button'
                size='lg'
                className={actionClassName}
                onClick={() => setAttempt((previous) => previous + 1)}
              >
                <RotateCw aria-hidden='true' />
                다시 시도
              </Button>
            ) : (
              <Button
                type='button'
                size='lg'
                className={actionClassName}
                disabled={image.status !== 'ready'}
                onClick={downloadImage}
              >
                {image.status === 'loading' ? (
                  <>
                    <Loader2
                      aria-hidden='true'
                      className='animate-spin motion-reduce:animate-none'
                    />
                    준비 중…
                  </>
                ) : (
                  <>
                    <Download aria-hidden='true' />
                    이미지 다운로드
                  </>
                )}
              </Button>
            )}
            {linkPath && (
              <ShareButton
                path={linkPath}
                title={title}
                location={location}
                label='링크 보내기'
                variant='ghost'
                className={cn(
                  actionClassName,
                  'border border-line-soft hover:bg-sunken'
                )}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
