'use client';

import { type ReactNode, useRef, useState, useSyncExternalStore } from 'react';

import { getImageProps } from 'next/image';

import {
  CoverImage,
  isPreOptimizedImageSrc,
  toYes24CoverBase,
  yes24CoverLoader,
} from '@repo/ui';

import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';

import { LIST_COVER_SIZES } from '../model/listCover';

// 5~12번째 표지는 6열 데스크톱에서 JS 실행 전에도 그린다. 좁은 화면에서는
// 같은 자리에 네트워크 요청이 없는 보통 판형의 빈 종이를 두고, 보일 때 교체한다.
const PAPER =
  'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%22104%22%20height=%22150%22/%3E';

// 데스크톱에서 쓰이지 않는 source도 지우면 브라우저가 표지를 다시 요청할 수 있다.
// 화면에 들어왔고 실제로 빈 종이가 선택된 경우에만 source를 해제한다.
const PaperSource = ({
  media,
  visible,
}: {
  media: string;
  visible: boolean;
}) => {
  const showCover = useSyncExternalStore(
    (notify) => {
      if (!visible) return () => {};
      const query = window.matchMedia(media);
      query.addEventListener('change', notify);
      return () => query.removeEventListener('change', notify);
    },
    () => visible && window.matchMedia(media).matches,
    () => false
  );
  return showCover ? null : <source media={media} srcSet={PAPER} />;
};

type Props = {
  index: number;
  itemId: string;
  title: string;
  fallbackSrc?: string | null;
  fallback: ReactNode;
};

export const CatalogCover = ({
  index,
  itemId,
  title,
  fallbackSrc,
  fallback,
}: Props) => {
  const ref = useRef<HTMLPictureElement>(null);
  const waitForViewport = index >= 4 && index < 12;
  const visible = useNearViewport(ref, {
    enabled: waitForViewport,
    rootMargin: '0px',
  });
  const [failedId, setFailedId] = useState<string | null>(null);
  const base = toYes24CoverBase(itemId);
  const useCdn = isPreOptimizedImageSrc(base);

  if (failedId === itemId) {
    return (
      <CoverImage
        src={fallbackSrc}
        alt={title}
        width={400}
        height={400}
        sizes={LIST_COVER_SIZES}
        fallback={fallback}
      />
    );
  }

  // next/image에 onError를 넘기면 hydration 때 src를 다시 할당한다.
  // picture가 고른 표지를 그대로 두고 이미 실패한 경우만 ref에서 처리한다.
  const { props } = getImageProps({
    src: base,
    loader: useCdn ? yes24CoverLoader : undefined,
    alt: title,
    width: 400,
    height: 400,
    sizes: LIST_COVER_SIZES,
    loading: 'eager',
    // 데스크톱 두 번째 줄도 LCP 후보라 첫 HTML에서 우선 요청한다.
    // 좁은 화면에서는 이 자리에 빈 종이가 선택되고, 스크롤로 나타날 때는 auto다.
    fetchPriority: index < 2 || (waitForViewport && !visible) ? 'high' : 'auto',
  });
  return (
    <picture ref={ref}>
      {waitForViewport && (
        <PaperSource
          visible={visible}
          media={
            index < 6
              ? '(width < 1280px)'
              : '(width < 1280px), (height < 720px)'
          }
        />
      )}
      {/* 두 열의 150px 높이 썸네일은 2배 미만에서 220px 사본을 쓴다.
          2배 이상은 400px 사본을 유지한다. 별도 preload는 두 사본을 모두 요청할 수 있다. */}
      {useCdn && (
        <source
          media='(width < 640px) and (resolution < 2dppx)'
          srcSet={`${base}/M`}
        />
      )}
      <img
        {...props}
        alt={title}
        ref={(img) => {
          if (img?.complete && !img.naturalWidth) setFailedId(itemId);
        }}
        onError={() => setFailedId(itemId)}
      />
    </picture>
  );
};
