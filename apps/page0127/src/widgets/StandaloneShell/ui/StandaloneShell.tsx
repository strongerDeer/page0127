import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { cn } from '@/shared/lib/utils';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { getShellUser, SiteFooter } from '@/widgets/AppShell';
import { TocMenu } from '@/widgets/Gnb';
import { ProfileDropdown } from '@/widgets/Gnb/ui/MemberMenus';

/**
 * 단독 랜딩 셸 — /sentence(오늘의 문장)·/typing/little-prince(온라인 필사) 공용
 *
 * 두 페이지는 "이 서비스만 써도 되는 랜딩"이라 사이트 GNB·하단 탭바 대신 전용 머리글만 둔다(HJ 11/24).
 * 그런데 그러면 돌아갈 길이 로고·내 서재 버튼뿐이고, 문의·약관 링크도 빠진다.
 * → 머리글은 그대로 두고 모바일 ☰ 목차와 사이트 푸터만 붙인다(HJ 11/26 A안).
 *
 * 사용자 정보는 레이아웃과 같은 getCurrentUser·getProfile(React cache)을 쓴다 —
 * 페이지가 이미 같은 요청에서 부르고 있어서 DB 를 한 번 더 읽지 않는다.
 */
type StandaloneShellProps = {
  /** 머리글 "page0127. | ○○" 의 오른쪽 이름 */
  title: string;
  /**
   * 오른쪽 이름을 누르면 갈 곳(예: 성향 테스트 결과에서 '독서 성향 테스트' → 테스트 첫 화면).
   * 없으면 지금처럼 로고와 한 덩어리로 홈에 간다.
   */
  titleHref?: string;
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
      {/* 높이 59px 고정 — 오늘의 문장 책상이 calc(100svh - 59px) 로 화면을 채운다(SentenceBook.module.css).
          ☰(36px)가 붙어도 머리글이 커지지 않게 py 대신 높이로 정한다.
          sticky top-0: 아이폰 Safari(iOS 26)는 상태바 뒤 색을 맨 위에 붙은 머리글에서 가져온다.
          relative 일 땐 회색 페이지 바탕을 집어 와 머리글 위가 번져 보였다(2026-11-30 HJ A안, Gnb 와 같게) */}
      {/* 배경·선은 화면 끝까지, 안쪽(로고~☰)은 page-width — 사이트 GNB 와 같은 가로선에 맞춘다(2026-12-04 HJ A안).
          전엔 px-4 sm:px-6 만 있어 큰 화면에서 로고가 화면 끝에 붙었다.
          폰 여백이 16→24px 로 늘어난 만큼 간격(gap)을 4px씩 줄여 390px 폰에서 '독서 성향 테스트'가 잘리지 않게 했다. */}
      <header className='sticky top-0 z-30 h-[59px] shrink-0 border-b border-line-soft bg-card'>
        <div className='page-width flex h-full items-center justify-between gap-2'>
          {titleHref ? (
            // 로고는 홈, 이름은 이 서비스 첫 화면 — 두 링크로 나눈다
            <div className='flex min-w-0 items-center gap-2 text-text-strong'>
              <IntentPrefetchLink
                href='/'
                className='text-lg font-bold text-primary'
                aria-label='page0127. 홈으로'
              >
                page0127.
              </IntentPrefetchLink>
              <span aria-hidden className='h-4 w-px bg-line-soft' />
              <IntentPrefetchLink
                href={titleHref}
                className='truncate text-base font-bold'
              >
                {title}
              </IntentPrefetchLink>
            </div>
          ) : (
            <IntentPrefetchLink
              href='/'
              className='flex min-w-0 items-center gap-2 text-text-strong'
              aria-label='page0127. 홈으로'
            >
              <span className='text-lg font-bold text-primary'>page0127.</span>
              <span aria-hidden className='h-4 w-px bg-line-soft' />
              <span className='truncate text-base font-bold'>{title}</span>
            </IntentPrefetchLink>
          )}
          <div className='flex shrink-0 items-center gap-1'>
            <IntentPrefetchLink
              href={shellUser ? libraryHref : loginHref}
              className={cn(
                !shellUser && emphasizeLogin
                  ? 'rounded-lg bg-primary px-3 py-2 text-sm font-bold text-primary-foreground hover:bg-primary/90 sm:px-4'
                  : 'rounded-lg px-2 py-1.5 text-sm text-text-subtle hover:bg-accent hover:text-text-strong sm:px-2.5',
                // PC 로그인은 아래 프로필 동그라미가 내 서재까지 맡는다
                shellUser && 'md:hidden'
              )}
            >
              {shellUser ? '내 서재' : '로그인'}
            </IntentPrefetchLink>
            {/*
            PC 는 보통 머리글처럼 프로필 동그라미 — 내 서재·문장 서랍 등·설정·로그아웃이 여기 있다.
            그래서 ☰ 목차엔 PC 에서 프로필 묶음을 넣지 않는다(2026-11-29 HJ, 목차 줄이기).
            폰은 머리글이 좁아 그대로 "내 서재" 글자 + ☰ 맨 위 프로필.
          */}
            {shellUser && (
              <div className='mr-1 hidden md:block'>
                <ProfileDropdown
                  photoUrl={shellUser.photoUrl}
                  displayName={shellUser.displayName}
                  username={shellUser.username}
                />
              </div>
            )}
            {/* 사이트 다른 화면과 같은 목차(PC·폰 모두) */}
            <TocMenu
              loginHref={loginHref}
              user={
                shellUser
                  ? {
                      photoUrl: shellUser.photoUrl,
                      displayName: shellUser.displayName,
                      username: shellUser.username,
                    }
                  : null
              }
            />
          </div>
        </div>
      </header>
      <div className={cn('flex-1', bodyClassName)}>{children}</div>
      <SiteFooter />
    </div>
  );
};
