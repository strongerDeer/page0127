import { Button } from '@repo/ui';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { AddBookButton } from './AddBookButton';
import { GnbNav } from './GnbNav';
import { GnbSearch } from './GnbSearch';
import { NotificationDropdown, ProfileDropdown } from './MemberMenus';
import { MobileBookSearch } from './MobileBookSearch';

/**
 * 통합 GNB — 로그인 전/후 모두 같은 상단 바를 쓴다.
 *
 * 콘텐츠 서비스(교보·밀리·리디)의 표준 골격:
 *   로고 · 주 메뉴 · 검색창 · (알림 · 추가 · 프로필 | 로그인 · 시작하기)
 * 로그인했다고 셸이 사이드바로 바뀌는 건 어드민 도구의 문법이다.
 */
type GnbUser = {
  userId: string;
  photoUrl: string | null;
  displayName: string;
  username: string | null;
};

type GnbProps = {
  /** null이면 비로그인 방문자 */
  user: GnbUser | null;
  pending?: boolean;
  loginHref?: string;
};

export const Gnb = ({ user, pending, loginHref = '/login' }: GnbProps) => {
  return (
    // 그림자는 "떠 있는 것"에만 — sticky 헤더는 1px 선으로 충분하다
    <header className='sticky top-0 z-40 border-b border-line bg-card'>
      <div className='page-width @container/header max-sm:px-[clamp(12px,calc(20vw-52px),24px)] flex h-[64px] items-center gap-[4px] sm:gap-3 min-[840px]:gap-6 lg:gap-10'>
        {/* 로고는 언제나 홈 — 내 서재는 메뉴·프로필에서 간다 */}
        <IntentPrefetchLink
          href='/'
          className='flex min-h-[44px] shrink-0 items-center text-primary'
        >
          <span className='sr-only'>page0127.</span>
          <span
            aria-hidden
            className='aspect-[546.1/113.5] w-[80px] min-[360px]:w-[92px] bg-current [mask:url(/brand/page0127-replay-wordmark.svg)_center/contain_no-repeat] @max-[16rem]/header:hidden'
          />
          <span
            aria-hidden
            className="hidden size-[32px] bg-[url('/brand/app-icon-96.webp')] bg-contain @max-[16rem]/header:block"
          />
        </IntentPrefetchLink>

        <GnbNav
          pending={pending}
          isLoggedIn={!!user}
          username={user?.username ?? null}
        />

        <div className='flex min-w-0 flex-1 group-has-[[data-typing-active]]/activity:hidden items-center gap-0 lg:gap-2'>
          {/* 메뉴 여백을 제외하고 입력창 180px과 오른쪽 간격 8px을 확보한다. */}
          <div className='@container/search flex min-w-[44px] flex-1 justify-end sm:pl-6 min-[840px]:pl-3 lg:pl-0'>
            <div className='hidden min-w-0 w-full max-w-[248px] xl:max-w-72 pr-2 @min-[11.75rem]/search:block'>
              <GnbSearch />
            </div>
            <div className='@min-[11.75rem]/search:hidden'>
              <MobileBookSearch />
            </div>
          </div>
          {pending ? (
            <span aria-hidden className='w-[88px] sm:w-[176px]' />
          ) : user ? (
            <>
              <NotificationDropdown userId={user.userId} />
              <div className='flex shrink-0 items-center md:gap-1 lg:gap-3'>
                <div className='hidden sm:block'>
                  <AddBookButton />
                </div>
                <ProfileDropdown
                  photoUrl={user.photoUrl}
                  displayName={user.displayName}
                  username={user.username}
                />
              </div>
            </>
          ) : (
            <>
              <Button
                asChild
                variant='ghost'
                className='px-2 max-lg:h-[44px] max-lg:px-[6px] max-lg:text-[13px] max-lg:text-text-subtle'
              >
                <IntentPrefetchLink href={loginHref}>로그인</IntentPrefetchLink>
              </Button>
              <Button
                asChild
                className='relative px-4 max-lg:ml-2 max-lg:h-[32px] max-lg:rounded-lg max-lg:px-[12px] max-lg:text-[13px] max-lg:after:absolute max-lg:after:-inset-y-[6px] max-lg:after:inset-x-0 @max-[16rem]/header:hidden'
              >
                <IntentPrefetchLink href={loginHref}>
                  시작하기
                </IntentPrefetchLink>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
