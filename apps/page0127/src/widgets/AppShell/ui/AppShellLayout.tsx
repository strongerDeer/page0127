import { Suspense } from 'react';

import { DemoBanner } from '@/features/demo-account';
import { SignupTracker } from '@/features/onboarding/ui/SignupTracker';
import { PendingShelfEntry } from '@/features/shelf-preview/ui/PendingShelfEntry';

import { Gnb, GnbNav } from '@/widgets/Gnb';
import { NewsProvider, NewsSeenTracker } from '@/widgets/news-notice';

import { SiteFooter } from './SiteFooter';

import type { ShellUser } from '../api/getShellUser';
import type { NewsStamp } from '@/widgets/news-notice';

// 프레젠테이션 전용 셸 (인증 게이트 없음)
// - 인증/리디렉션은 호출하는 레이아웃이 책임지고, 여기선 화면 구성만 한다
// - 로그인 전/후 모두 같은 상단 GNB를 쓴다 — 로그인했다고 셸이
//   사이드바로 바뀌는 건 콘텐츠 서비스가 아니라 어드민 도구의 문법이다
type AppShellLayoutProps = {
  /** null이면 비로그인 방문자 */
  user: ShellUser | null;
  /**
   * 최근 소식(공지 기록·책 이야기) — 메뉴 빨간 점과 서재 소식 카드가 쓴다.
   * 레이아웃이 서버에서 getNewsStamps() 로 읽어 넘긴다(widgets/news-notice).
   */
  pending?: boolean;
  loginHref?: string;
  news: NewsStamp[];
  children: React.ReactNode;
};

export const AppShellLayout = ({
  user,
  news,
  pending,
  loginHref,
  children,
}: AppShellLayoutProps) => {
  return (
    <NewsProvider stamps={news}>
      <div className='flex min-h-screen flex-col'>
        {/*
        스킵 링크: 키보드 사용자가 반복되는 GNB를 건너뛰고 본문으로 바로 이동.
        sr-only로 평소엔 숨기고, 포커스되면(focus:) 좌상단에 드러난다.
      */}
        <a
          href='#main-content'
          className='sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground'
        >
          본문 바로가기
        </a>
        {/* 리뷰어용 체험 계정 — 지금 체험 중이고 저장은 안 된다는 것을 늘 보여 준다 */}
        {user?.isDemo && <DemoBanner />}
        <Gnb pending={pending} user={user} loginHref={loginHref} />
        {/*
        탭바 높이 확보는 이제 푸터가 맡는다 — 본문 다음에 푸터가 오므로
        여기서도 pb 를 주면 본문과 푸터 사이에 빈 띠가 두 번 생긴다.
      */}
        <main id='main-content' className='flex-1'>
          {children}
        </main>
        {/*
        푸터는 로그인 여부와 상관없이 붙인다. 문의·개인정보처리방침·이용약관은
        쓰다가 막힌 사람(=로그인한 사람)이 가장 필요로 하는 것들이다.
        탭바가 있는 모바일에서는 푸터 끝이 가리므로 그만큼 아래 여백을 더한다.
      */}
        <SiteFooter className='pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0' />
        <GnbNav
          pending={pending}
          mobile
          isLoggedIn={!!user}
          username={user?.username ?? null}
        />
        {/* 홈 맛보기에서 고른 책·목표를 로그인 직후 서재에 담는다 (보관분이 없으면 아무 일도 안 한다).
          온보딩을 마친 뒤에만 — 온보딩 중 주소창으로 홈에 와도 미리 담기지 않게 한다 */}
        {user?.onboarded && (
          <>
            <Suspense fallback={null}>
              <SignupTracker />
            </Suspense>
            <PendingShelfEntry />
          </>
        )}
        {/* /updates·/blog 같은 소식 페이지를 열면 그 소식을 "봤다"로 남긴다(빨간 점 끄기) */}
        <NewsSeenTracker />
      </div>
    </NewsProvider>
  );
};
