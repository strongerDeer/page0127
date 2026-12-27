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
      <div className='page-width @container/header max-sm:px-[clamp(12px,calc(20vw-52px),24px)] flex h-[64px] items-center gap-[4px] sm:gap-3 lg:gap-10'>
        {/* 로고는 언제나 홈 — 내 서재는 메뉴·프로필에서 간다 */}
        <IntentPrefetchLink
          href='/'
          className='shrink-0 text-base min-[360px]:text-lg font-bold text-primary'
        >
          <span className='@max-[16rem]/header:sr-only'>page0127.</span>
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

        <div className='ml-auto flex group-has-[[data-typing-active]]/activity:hidden shrink-0 items-center gap-0.5 sm:gap-2'>
          <div className='hidden lg:block lg:w-56 xl:w-72'>
            <GnbSearch />
          </div>
          <div className='lg:hidden'>
            <MobileBookSearch />
          </div>
          {pending ? (
            <span aria-hidden className='w-12 lg:w-36' />
          ) : user ? (
            <>
              <NotificationDropdown userId={user.userId} />
              <div className='hidden items-center gap-3 lg:flex'>
                <AddBookButton />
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
                className='max-sm:h-[40px] px-[8px]'
              >
                <IntentPrefetchLink href={loginHref}>로그인</IntentPrefetchLink>
              </Button>
              <Button
                asChild
                className='max-sm:h-[40px] px-[10px] sm:px-4 @max-[16rem]/header:hidden'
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
