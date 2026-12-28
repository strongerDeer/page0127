'use client';

import { useRef } from 'react';

import Image from 'next/image';

import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';

export const CalendarPosterImage = ({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) => {
  const slot = useRef<HTMLSpanElement>(null);
  const near = useNearViewport(slot);

  return (
    <span ref={slot} className='absolute inset-0 block'>
      {near && (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          loading='eager'
          className='object-cover'
        />
      )}
    </span>
  );
};
