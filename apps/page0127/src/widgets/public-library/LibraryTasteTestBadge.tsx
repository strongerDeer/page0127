import Image from 'next/image';
import Link from 'next/link';

import { ChevronRight } from 'lucide-react';

import { toPersonalityImageSrc } from '@/entities/taste-analysis/model/personalityImages';

import type { PublicTasteTestBadge } from '@/entities/taste-test/server';

export const LibraryTasteTestBadge = ({
  result,
}: {
  result: PublicTasteTestBadge;
}) => {
  const image = toPersonalityImageSrc(result.slug);
  return (
    <Link
      href={`/taste-test/${result.slug}`}
      prefetch={false}
      className='mt-2 inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-line-soft bg-card py-0.5 pr-2.5 pl-1.5 text-xs hover:border-primary/50 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
    >
      <Image
        src={image}
        width={26}
        height={26}
        alt=''
        className='size-[26px] shrink-0'
        unoptimized
      />
      <span className='min-w-0 break-keep [overflow-wrap:anywhere]'>
        <span className='text-text-subtle'>12문항 테스트</span>{' '}
        <span className='font-semibold text-text-strong'>{result.name}</span>
      </span>
      <ChevronRight
        className='size-3.5 shrink-0 text-text-subtle'
        aria-hidden
      />
    </Link>
  );
};
