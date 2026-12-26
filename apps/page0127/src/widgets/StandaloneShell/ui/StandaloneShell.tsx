import { LogIn, Menu, UserRound } from 'lucide-react';

import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { cn } from '@/shared/lib/utils';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { getShellUser, SiteFooter } from '@/widgets/AppShell';
import { discoverPath } from '@/widgets/Gnb';
import { ProfileDropdown } from '@/widgets/Gnb/ui/MemberMenus';

type StandaloneShellProps = {
  /** 머리글 "page0127. | ○○" 의 오른쪽 이름 */
  title: string;
  /**
   * 오른쪽 이름을 누르면 갈 곳(예: 성향 테스트 결과에서 '독서 성향 테스트' → 테스트 첫 화면).
   */
  titleHref: string;
  /** 비로그인일 때 로그인 버튼이 갈 곳(로그인 뒤 이 페이지로 돌아오게 next 를 붙여서) */
  loginHref: string;
  /** 비로그인 로그인 버튼을 파란 버튼으로 강조할지(필사는 진행도 저장 때문에 강조) */
  emphasizeLogin?: boolean;
  /** 본문 칸 배경(예: 오늘의 문장의 하늘색 책상) — 머리글·푸터는 늘 카드색 */
  bodyClassName?: string;
  children: React.ReactNode;
};

export const StandaloneShell = async ({
  title,
  titleHref,
  loginHref,
  emphasizeLogin = false,
  bodyClassName,
  children,
}: StandaloneShellProps) => {
  const user = await getCurrentUser();
  const shellUser = user ? await getShellUser(user) : null;
  const libraryHref = shellUser?.username ? `/${shellUser.username}` : '/';

  return (
    <div className='flex min-h-svh flex-col'>
      {/* 오늘의 문장 책상은 기본 머리글 높이 59px을 기준으로 한다. */}
      <header className='sticky top-0 z-30 min-h-[59px] shrink-0 border-b border-line-soft bg-card'>
        <div className='page-width flex min-h-[58px] items-center justify-between gap-1 max-sm:px-[clamp(12px,calc(20vw-52px),24px)] @container'>
          <div className='flex min-w-0 items-center gap-[8px] text-text-strong'>
            <IntentPrefetchLink
              href='/'
              className='flex min-h-[44px] shrink-0 items-center text-lg font-bold text-primary'
              aria-label='page0127. 홈으로'
            >
              <span className='hidden @min-[21rem]:inline'>page0127.</span>
              <span
                aria-hidden
                className="size-[32px] bg-[url('/brand/app-icon-96.webp')] bg-contain @min-[21rem]:hidden"
              />
            </IntentPrefetchLink>
            <span aria-hidden className='h-4 w-px bg-line-soft' />
            <IntentPrefetchLink
              href={titleHref}
              className='flex min-h-[44px] items-center min-w-0 break-keep [overflow-wrap:anywhere] text-base font-bold leading-tight'
            >
              {title}
            </IntentPrefetchLink>
          </div>
          <div className='flex shrink-0 items-center gap-1'>
            <IntentPrefetchLink
              href={shellUser ? libraryHref : loginHref}
              className={cn(
                'inline-flex min-h-[44px] min-w-[44px] @max-[18rem]:px-0 items-center justify-center',
                !shellUser && emphasizeLogin
                  ? 'rounded-lg bg-primary px-3 py-2 text-sm font-bold text-primary-foreground hover:bg-primary/90 sm:px-4'
                  : 'rounded-lg px-2 py-1.5 text-sm text-text-subtle hover:bg-accent hover:text-text-strong sm:px-2.5',
                // PC 로그인은 아래 프로필 동그라미가 내 서재까지 맡는다
                shellUser && 'md:hidden'
              )}
            >
              <span className='@max-[18rem]:sr-only'>
                {shellUser ? '내 서재' : '로그인'}
              </span>
              {shellUser ? (
                <UserRound
                  aria-hidden
                  className='hidden size-[20px] @max-[18rem]:block'
                />
              ) : (
                <LogIn
                  aria-hidden
                  className='hidden size-[20px] @max-[18rem]:block'
                />
              )}
            </IntentPrefetchLink>
            {shellUser && (
              <div className='mr-1 hidden md:block'>
                <ProfileDropdown
                  photoUrl={shellUser.photoUrl}
                  displayName={shellUser.displayName}
                  username={shellUser.username}
                />
              </div>
            )}
            {/* 둘러보기로 이동(PC·폰 모두) */}
            <IntentPrefetchLink
              href={discoverPath}
              aria-label='둘러보기'
              className='inline-flex size-[44px] items-center justify-center text-text-subtle'
            >
              <Menu aria-hidden strokeWidth={1.8} className='size-[20px]' />
            </IntentPrefetchLink>
          </div>
        </div>
      </header>
      <div className={cn('flex-1', bodyClassName)}>{children}</div>
      <SiteFooter />
    </div>
  );
};
