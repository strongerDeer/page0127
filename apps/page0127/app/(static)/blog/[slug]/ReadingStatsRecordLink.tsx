'use client';

import { useRef } from 'react';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';
import { TrackView } from '@/shared/lib/analytics/TrackView';
import { useNearViewport } from '@/shared/lib/hooks/useNearViewport';

const recordPath = '/books/add?status=completed&from=reading-stats';

export const ReadingStatsRecordLink = () => {
  const ref = useRef<HTMLParagraphElement>(null);
  const visible = useNearViewport(ref, { rootMargin: '0px' });

  return (
    <p ref={ref} className='mt-3'>
      {visible && <TrackView event='blog_reading_stats_record_view' />}
      <CtaLink
        href={`/login?next=${encodeURIComponent(recordPath)}`}
        prefetch={false}
        location='blog_reading_stats_record'
        className='font-semibold text-primary underline underline-offset-4'
      >
        올해 읽은 책 한 권 기록하기
      </CtaLink>
    </p>
  );
};
