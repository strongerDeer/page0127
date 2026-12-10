'use client';

import { useState } from 'react';

export const ReaderPhoto = ({ src }: { src: string }) => {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (failedSrc === src) return null;

  return (
    // 프로필 URL을 기존처럼 브라우저에서 읽되, 접힌 프로필은 펼칠 때 로드한다.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      width={36}
      height={36}
      alt=''
      loading='lazy'
      decoding='async'
      className='absolute inset-0 size-full bg-accent object-cover'
      onError={() => setFailedSrc(src)}
    />
  );
};
