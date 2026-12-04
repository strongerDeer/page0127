import Image from 'next/image';

import { isPreOptimizedImageSrc } from '@repo/ui';
import { ArrowUpRight } from 'lucide-react';

import { CtaLink } from '@/shared/lib/analytics/CtaLink';

import { Yes24AddonTooltip } from './Yes24AddonTooltip';

const YES24_ICON_SRC =
  'https://image.yes24.com/sysimage/renew/gnb/favicon_n.ico';

export const Yes24BlogAffiliateNotice = () => (
  <p className='text-sm text-text-subtle'>
    예스24 제휴 링크를 통한 구매 시 수수료를 받을 수 있어요.
  </p>
);

export const Yes24AddonLink = ({
  href,
  location,
}: {
  href: string;
  location: 'book_info_yes24_addon' | 'blog_yes24_addon';
}) => (
  <div className='relative mr-3 inline-flex max-w-full'>
    <CtaLink
      href={href}
      location={location}
      prefetch={false}
      target='_blank'
      rel='sponsored noopener noreferrer'
      className='inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm font-medium whitespace-nowrap text-slate-900 transition-colors hover:bg-slate-50'
    >
      <Image
        src={YES24_ICON_SRC}
        alt=''
        width={20}
        height={20}
        unoptimized={isPreOptimizedImageSrc(YES24_ICON_SRC)}
        className='size-5 shrink-0 rounded-full object-cover'
      />
      예스24에서 구매
      <ArrowUpRight aria-hidden='true' className='size-4 shrink-0' />
    </CtaLink>
    <Yes24AddonTooltip />
  </div>
);
