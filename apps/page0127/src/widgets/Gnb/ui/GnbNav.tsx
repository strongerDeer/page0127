'use client';
import { usePathname } from 'next/navigation';

import { Plus } from 'lucide-react';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { cn } from '@/shared/lib/utils';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { PUBLIC_SHELF_LABEL } from '@/entities/profile/model/officialLibrary';

import { requestNewBookEntry } from '@/features/book/lib/newBookEntry';
import { coachTarget } from '@/features/onboarding/model/coachTips';

import { NewsDot, useUnseenNews } from '@/widgets/news-notice';

import {
  activeNavigation,
  discoverPath,
  navigation,
} from '../model/navigation';

export const GnbNav = ({
  isLoggedIn,
  username,
  pending,
  mobile = false,
}: {
  isLoggedIn: boolean;
  username: string | null;
  pending?: boolean;
  mobile?: boolean;
}) => {
  const pathname = usePathname();
  const { stories, updates } = useUnseenNews();
  return (
    <nav
      aria-label={mobile ? '하단 탭 메뉴' : '주요 메뉴'}
      data-bottom-bar={mobile ? '' : undefined}
      className={
        mobile
          ? 'fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-card shadow-[0_-3px_16px_rgb(18_53_90/0.035)] pb-[env(safe-area-inset-bottom)] sm:hidden pl-[max(2.5vw,env(safe-area-inset-left))] pr-[max(2.5vw,env(safe-area-inset-right))]'
          : 'hidden shrink-0 items-center gap-3 sm:flex md:gap-4 lg:gap-6 xl:gap-8 group-has-[[data-typing-active]]/activity:ml-auto'
      }
    >
      {navigation(isLoggedIn, username, mobile).map(
        ({ href, label, icon: Icon }) => {
          if (pending && label === PUBLIC_SHELF_LABEL)
            return (
              <span
                key='pending'
                aria-hidden
                className={mobile ? 'min-w-0 flex-1' : 'w-[4rem]'}
              />
            );
          const active = activeNavigation(pathname, href);
          const add = mobile && Icon === Plus;
          const destination = add
            ? 'add'
            : href === discoverPath
              ? 'discover'
              : href === '/blog'
                ? 'blog'
                : href === '/books/all'
                  ? 'catalog'
                  : label === PUBLIC_SHELF_LABEL
                    ? 'official'
                    : 'library';
          const dot =
            href === '/blog' && stories
              ? '새 글'
              : href === discoverPath && updates
                ? '새 소식'
                : null;
          return (
            <IntentPrefetchLink
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                if (add && isLoggedIn) requestNewBookEntry();
                trackEvent('cta_click', {
                  location: `${mobile ? 'mobile' : 'desktop'}_${destination}`,
                });
              }}
              {...(add && isLoggedIn ? coachTarget('add-book') : {})}
              className={cn(
                'relative flex cursor-pointer items-center justify-center whitespace-nowrap transition-colors hover:text-primary',
                !mobile &&
                  href !== discoverPath &&
                  'group-has-[[data-typing-active]]/activity:hidden',
                !mobile &&
                  (label === PUBLIC_SHELF_LABEL || label === '내 서재') &&
                  'w-[4rem]',
                mobile
                  ? 'min-h-[56px] min-w-0 flex-1 flex-col gap-[4px] text-[11px] min-[375px]:text-xs font-medium'
                  : 'h-16 text-[13px] md:text-sm font-semibold',
                active
                  ? 'font-bold text-primary'
                  : mobile
                    ? 'text-text-subtle'
                    : 'text-text-strong',
                active &&
                  !mobile &&
                  'after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary'
              )}
            >
              <span
                className={cn(
                  'relative inline-flex items-center',
                  add &&
                    '-mt-3 size-[36px] justify-center rounded-xl transition-transform motion-safe:hover:-translate-y-0.5 bg-primary text-primary-foreground'
                )}
              >
                {mobile && (
                  <Icon
                    aria-hidden
                    className={add ? 'size-6' : 'size-5'}
                    strokeWidth={active && !add ? 2.2 : 1.8}
                  />
                )}
                {!mobile && label}
                {dot && <NewsDot label={dot} className='-right-1.5 -top-0.5' />}
              </span>
              {mobile && (
                <span className='max-w-full whitespace-normal text-center leading-tight [overflow-wrap:anywhere]'>
                  {label}
                </span>
              )}
            </IntentPrefetchLink>
          );
        }
      )}
    </nav>
  );
};
