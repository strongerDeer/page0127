'use client';

import { useState } from 'react';

import Image, { type ImageProps } from 'next/image';

import { isPreOptimizedImageSrc } from '@repo/ui';

import { shouldResizeStoryImage } from '../model/bodyImage';

type Props = Pick<
  ImageProps,
  | 'sizes'
  | 'className'
  | 'style'
  | 'draggable'
  | 'aria-hidden'
  | 'fetchPriority'
  | 'loading'
> & {
  src: string;
  alt: string;
  width: number;
  height: number;
  fallbackSrc?: string;
};

// 원격 사진은 기본적으로 원본을 유지한다. 이 서비스의 큰 공개 이야기 그림에만
// 예외로 미리보기를 요청하고, 변환 한도 초과나 네트워크 오류 시 원본으로 한 번 복구한다.
export const StoryPreviewImage = ({
  src,
  width,
  height,
  alt,
  fallbackSrc,
  ...props
}: Props) => {
  const [failed, setFailed] = useState<string | null>(null);
  const [broken, setBroken] = useState<string | null>(null);
  if (broken === src && fallbackSrc)
    return (
      <Image
        {...props}
        unoptimized
        alt={alt}
        width={width}
        height={height}
        src={fallbackSrc}
      />
    );
  const remote = isPreOptimizedImageSrc(src);
  const preview =
    failed !== src &&
    (!remote || src.startsWith('https://')) &&
    shouldResizeStoryImage({ src, width });
  return (
    <Image
      key={preview ? 'preview' : 'original'}
      src={src}
      width={width}
      height={height}
      alt={alt}
      {...props}
      unoptimized={!preview}
      onError={
        preview
          ? () => setFailed(src)
          : fallbackSrc
            ? () => setBroken(src)
            : undefined
      }
    />
  );
};
