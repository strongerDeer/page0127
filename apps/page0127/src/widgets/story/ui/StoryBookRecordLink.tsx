'use client';

import {
  STORY_BOOK_CTA_LOCATION,
  trackEvent,
} from '@/shared/lib/analytics/trackEvent';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

export const StoryBookRecordLink = ({
  href,
  storySlug,
}: {
  href: string;
  storySlug?: string;
}) => (
  <IntentPrefetchLink
    href={href}
    className='inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90'
    onClick={() => {
      if (storySlug) {
        trackEvent('cta_click', {
          location: STORY_BOOK_CTA_LOCATION,
          story_slug: storySlug,
        });
      }
    }}
  >
    책 정보 보고 서재에 담기
  </IntentPrefetchLink>
);
