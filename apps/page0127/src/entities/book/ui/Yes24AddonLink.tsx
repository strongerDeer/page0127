import Image from 'next/image';

import { isPreOptimizedImageSrc } from '@repo/ui';
import { ArrowUpRight } from 'lucide-react';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';

import { Yes24AddonTooltip } from './Yes24AddonTooltip';

const YES24_ICON_SRC =
  'https://image.yes24.com/sysimage/renew/gnb/favicon_n.ico';

export const Yes24AddonLink = ({
  href,
  location,
}: {
  href: string;
  location: 'book_info_yes24_addon' | 'blog_yes24_addon';
}) => {
  const isBookDetail = location === 'book_info_yes24_addon';

  return (
    <div className='relative mr-3 inline-flex max-w-full'>
      <CtaLink
        href={href}
        location={location}
        prefetch={false}
        target='_blank'
        rel='nofollow sponsored noopener noreferrer'
        className={`inline-flex h-10 items-center rounded-lg border border-line bg-white text-sm font-medium whitespace-nowrap text-slate-900 transition-colors hover:bg-slate-50 dark:bg-card dark:text-text-strong dark:hover:bg-muted ${
          isBookDetail
            ? 'gap-1.5 px-2.5 sm:gap-2 sm:px-3.5 @max-[18rem]/book-details:gap-1 @max-[18rem]/book-details:px-2'
            : 'gap-2 px-3.5'
        }`}
      >
        <Image
          src={YES24_ICON_SRC}
          alt=''
          aria-hidden='true'
          width={20}
          height={20}
          unoptimized={isPreOptimizedImageSrc(YES24_ICON_SRC)}
          className='size-5 shrink-0 rounded-full object-cover @max-[16rem]/book-details:hidden'
        />
        {isBookDetail ? '예스24 구매' : '예스24에서 구매'}
        <ArrowUpRight aria-hidden='true' className='size-4 shrink-0' />
      </CtaLink>
      <Yes24AddonTooltip />
    </div>
  );
};
