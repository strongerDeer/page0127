'use client';

import { useId } from 'react';

import Image from 'next/image';

import { isPreOptimizedImageSrc } from '@repo/ui';

import type { typingCards } from '../model/typingCards';

export const TypingArtwork = ({
  work,
  className,
  eager = false,
}: {
  work: (typeof typingCards)[number];
  className: string;
  eager?: boolean;
}) => {
  const id = useId();
  const carol = work.slug === 'christmas-carol';
  return (
    <>
      {carol && (
        <svg aria-hidden width='0' height='0' className='absolute'>
          <defs>
            {/* 캐럴 원화의 녹색 바탕(G-R 약 20)을 투명하게 하고 촛불·별과 검은 윤곽은 유지한다. */}
            <filter id={id} colorInterpolationFilters='sRGB'>
              <feColorMatrix
                type='matrix'
                values='1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  22 -22 0 1 0'
              />
            </filter>
          </defs>
        </svg>
      )}
      <Image
        src={work.hero}
        alt=''
        draggable={false}
        unoptimized={isPreOptimizedImageSrc(work.hero)}
        loading={eager ? 'eager' : 'lazy'}
        width={carol ? 1080 : 720}
        height={carol ? 337 : 227}
        className={className}
        style={carol ? { filter: 'url(#' + id + ')' } : undefined}
      />
    </>
  );
};
