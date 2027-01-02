import { Suspense } from 'react';

import { Toaster } from '@repo/ui';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

import { GaRouteTracker } from '@/shared/lib/analytics/GaRouteTracker';
import { GoogleAnalytics } from '@/shared/lib/analytics/GoogleAnalytics';
import { LoginOutcomeTracker } from '@/shared/lib/analytics/LoginOutcomeTracker';
import { MicrosoftClarity } from '@/shared/lib/analytics/MicrosoftClarity';
import { NaverAnalytics } from '@/shared/lib/analytics/NaverAnalytics';
import { PushOpenTracker } from '@/shared/lib/analytics/PushOpenTracker';
import { AUTH_HINT_SCRIPT } from '@/shared/lib/auth/hasAuthCookie';
import { ServiceWorkerRegistrar } from '@/shared/lib/pwa/ServiceWorkerRegistrar';
import { WebVitalsReporter } from '@/shared/lib/rum/WebVitalsReporter';
import { QueryProvider } from '@/shared/providers/QueryProvider';

import { CurrentUserProvider } from '@/entities/user/providers/CurrentUserProvider';

import { SentenceOriginTracker } from '@/features/daily-sentence/ui/SentenceOriginTracker';
import { SignupTracker } from '@/features/onboarding/ui/SignupTracker';

import { RecordingExclusionReporter } from '@/widgets/visit/RecordingExclusionReporter';
import { VisitReporter } from '@/widgets/visit/VisitReporter';

import type { Metadata, Viewport } from 'next';

import './globals.css';

// 본문 서체는 Pretendard (한글 서비스인데 라틴 전용 Geist를 쓰고 있었다).
// dynamic subset — 브라우저가 페이지에 실제 등장하는 글자 조각만 내려받는다.
// (가변폰트 전체는 2.1MB, dynamic subset은 실사용 100KB 안팎)
const PRETENDARD_CSS =
  'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';

// 스크립트로 넣은 스타일시트는 렌더링을 막지 않는다(파서가 기다리지 않는다).
// CSP script-src 에 'unsafe-inline' 이 이미 있어 인라인 스크립트가 허용된다.
//
// 붙이는 시점은 window load 뒤다(2026-11-23). 한글 제목이 많은 전체 도서는 글꼴 조각을
// 13개(약 336KB) 받는데, 바로 붙이면 첫 화면 표지(LCP)·JS 와 같은 시간에 대역폭을 나눠 썼다.
// font-display: swap 이라 그 전에도 시스템 글꼴로 글자는 다 보인다 — 바뀌는 순간만 조금 늦어진다.
// 책 이야기는 글꼴 조각마다 한글 폭이 달라지면 제목·버튼·첫 문단이 여러 번 밀린다.
// 시스템 글꼴로 바로 보여 주고 첫 부분에 쓰인 글자를 모아서 한 번에 전환한다.
// 로드 실패와 지연 시에도 글을 계속 읽을 수 있고, 다른 화면의 로드 순서는 유지한다.
const loadPretendardScript = `(function(){
  function load() {
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = ${JSON.stringify(PRETENDARD_CSS)};
    var story = document.querySelector('[data-story-article]');
    if (story && document.fonts && document.fonts.load) {
      var root = document.documentElement;
      function done() { root.removeAttribute('data-story-font-pending'); }
      root.setAttribute('data-story-font-pending', '');
      link.onerror = done;
      link.onload = function(){
        var timer = setTimeout(done, 4000);
        function finish() { clearTimeout(timer); done(); }
        document.fonts.load('400 17px "Pretendard Variable"', story.innerText.slice(0, 1200)).then(finish, finish);
      };
    }
    document.head.appendChild(link);
  }
  if (document.readyState === 'complete') load();
  else window.addEventListener('load', load, {once:true});
})();`;

// 사이트 절대 URL — sitemap/robots/OG 이미지가 절대 경로를 만들 때 공통으로 참조
// (환경변수 미설정 시 로컬 기본값으로 폴백)
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

// 네이버 서치어드바이저 소유권 확인 코드. 구글 코드처럼 공개값이라 코드에 둔다.
// (한국 서비스인데 네이버에 등록하지 않으면 검색 유입이 구조적으로 0이다)
//
// 네이버는 http·https 를 서로 다른 사이트로 등록하고 코드도 따로 준다.
// 처음엔 http://page0127.com 으로 등록돼 있었고(2026-08), https 를 새로 등록하며
// 코드가 하나 더 생겼다. 메타 태그는 여러 개 둬도 되니 둘 다 남긴다.
const naverSiteVerification = [
  'bc5b7246d5e207d26d0b8a16cf699841c49c82e2', // http://page0127.com
  '1d82b46eae27cbe45ae54398b7c9908b7f5dfcd9', // https://page0127.com
];

// "독서 기록"을 제목에 넣는다 — Bing "독서기록" 상위 10곳 중 9곳이 제목에 이 말을 쓰고,
// 홈 제목엔 없었다(2026-11-23). 브랜드 문구는 뒤에 그대로 남긴다.
// 2026-12-01: 네이버 월간 검색수가 독서노트 2,920 · 독서기록장 1,580 · 독서기록 790 →
// "독서 기록장"으로 바꾼다("독서 기록"도 품고 있어 기존 검색어를 잃지 않는다).
const siteTitle = 'page0127. - 독서 기록장, 책장을 보면 그 사람이 보인다';
// 설명은 75~80자로 둔다. 네이버 서치어드바이저가 "80자 이내"를 권하고(2026-11-30),
// 70자일 땐 Bing "Meta descriptions too short"에 걸렸다(2026-11-26) — 그 사이로 맞춘다.
// 핵심("링크 하나로 책장"·"독서 기록장"·서비스 이름)을 앞에 두고, "독서노트"를 뒤에 끼운다.
// 자기 설명이 없는 페이지와 공유 카드(openGraph·twitter)도 이 값을 물려받는다.
const siteDescription =
  '앱 설치 없이 링크 하나로 책장을 보여 주는 독서 기록장, page0127.이에요. 읽은 책과 문장을 독서노트처럼 남기고 친구 책장도 구경해요.';

/*
  메타데이터 (Metadata)
  - SEO를 위한 정보 설정
  - 검색 엔진, SNS 공유 시 표시됨

  metadataBase:
  - Open Graph/트위터 이미지의 상대 경로를 절대 URL로 변환하는 기준
  - opengraph-image.tsx가 생성한 /opengraph-image 도 이 기준으로 절대화됨
*/
/*
  뷰포트·테마 색

  themeColor 는 모바일 브라우저의 주소창·상태바 색을 바꾼다. 안드로이드 크롬에서
  화면 맨 위 띠가 브랜드 색이 되어, 스크롤하는 동안 브랜드 인상이 화면 밖까지
  이어진다. 값은 파비콘 바탕과 같은 blue/600 이다 — 다르면 아이콘과 띠가 따로 논다.

  metadata 가 아니라 viewport 로 나가는 이유: Next.js 14부터 themeColor·colorScheme·
  viewport 는 metadata 에서 분리됐다. metadata 에 두면 빌드 경고가 뜬다.

  viewportFit: 'cover' (2026-11-30 HJ A안):
  하단 메뉴가 아이폰 홈 표시줄을 피하도록 safe-area-inset-bottom을 사용한다.
  홈 화면 앱(standalone)은 statusBarStyle 'default' 라 콘텐츠가 상태바 밑으로 들어가지 않는다.
*/
export const viewport: Viewport = {
  themeColor: '#1e69cb',
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: siteTitle,
  description: siteDescription,
  keywords:
    '독서 기록장, 독서노트, 독서 기록, 독서 앱, 책 추천, 독서 성향 분석',
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    url: siteUrl,
    siteName: 'page0127.',
    title: siteTitle,
    description: siteDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: siteTitle,
    description: siteDescription,
  },
  // 표준 주소(canonical)는 여기 두지 않는다. 루트 레이아웃의 값은 자기 값을 안
  // 적은 모든 페이지에 물려져서, /updates·/privacy 같은 페이지까지 "원본은 홈"이라고
  // 말하게 된다(구글 서치 콘솔 "적절한 표준 태그가 포함된 대체 페이지"로 빠졌다).
  // 홈은 (public)/page.tsx 가, 나머지 공개 페이지는 각자 자기 주소를 적는다.
  // 검색 결과 옆 썸네일을 큰 크기까지 써도 된다고 알린다(HJ 2026-12-02, 대온실 글 썸네일).
  // 안 적으면 구글은 기본 크기로만 판단해 블로그 관계도·지도 같은 우리 그림의 썸네일을 망설일 수 있다.
  // ⚠️ metadata 는 얕게 병합된다 — 페이지·레이아웃이 robots 를 따로 주면 이 값은 사라진다.
  // 그 자리(표지 페이지 noimageindex, noindex 페이지)는 어차피 썸네일이 안 뜨는 곳이라 그대로 둔다.
  robots: { 'max-image-preview': 'large' },
  // iOS 홈 화면 앱 — 이 값이 있어야 사파리가 "웹 앱"으로 띄운다(웹푸시는 그 안에서만 된다).
  // 홈 화면 아이콘 아래 이름도 이 title 을 쓴다. (manifest.ts 의 display: 'standalone' 과 짝)
  appleWebApp: {
    capable: true,
    title: 'page0127.',
    statusBarStyle: 'default',
  },
  // 검색엔진과 애드센스 소유권 확인용 공개 메타 태그. 광고 스크립트는 로드하지 않는다.
  verification: {
    google: 'S1f6m1CJ5CxxM962yAvh8gvAErhndacXCGb1R1R0-JU',
    other: {
      'naver-site-verification': naverSiteVerification,
      'google-adsense-account': 'ca-pub-4513326283632634',
    },
  },
};

/*
  Root Layout (Server Component)
  - 모든 페이지에 공통으로 적용되는 레이아웃
  - <html>, <body> 태그 포함
  - 전역 폰트 설정
  - React Query Provider 추가

  참고:
  - 기본적으로 Server Component (별도 지시어 없음)
  - 'use client' 없으면 서버에서만 실행
*/
const RootLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return (
    // suppressHydrationWarning: 아래 AUTH_HINT_SCRIPT 가 하이드레이션 전에 data-auth 를 붙인다(다크 모드 표시와 같은 방식)
    <html lang='ko-KR' suppressHydrationWarning>
      <head>
        {/* 첫 페인트 전에 로그인 쿠키 유무만 보고 <html data-auth> 표시 — 손님 전용 블록이
            그린 뒤에 생기거나 접히며 화면을 밀지 않게(2026-12-07 책 정보 CLS). hasAuthCookie.ts 참고 */}
        <script dangerouslySetInnerHTML={{ __html: AUTH_HINT_SCRIPT }} />
        {/* 폰트 CDN — 미리 연결해 두어야 첫 글자가 늦게 뜨지 않는다 */}
        <link
          rel='preconnect'
          href='https://cdn.jsdelivr.net'
          crossOrigin='anonymous'
        />
        {/* 책 표지 이미지 서버 — 목록·상세의 LCP 가 YES24 표지라(2026-11-16 CI 실측)
            첫 표지 요청 전에 연결(DNS·TLS)을 미리 열어 둔다. 이미지는 CORS 요청이 아니라 crossOrigin 없음 */}
        <link rel='preconnect' href='https://image.yes24.com' />
        {/* 폰트 CSS 는 화면 그리기를 막지 않게, 페이지 load 뒤에 스크립트로 붙인다.
            <link rel='stylesheet'> 로 두면 이 CSS 를 다 받을 때까지 첫 글자가
            안 뜬다(모바일 실측 0.8~0.9초). 어차피 font-display: swap 이라 폰트가
            오기 전엔 시스템 글꼴로 보이므로, CSS 만 기다리게 할 이유가 없다. */}
        <script dangerouslySetInnerHTML={{ __html: loadPretendardScript }} />
        <noscript>
          <link rel='stylesheet' href={PRETENDARD_CSS} />
        </noscript>
      </head>
      <body className='antialiased'>
        {/* antialiased: 폰트 렌더링 최적화 */}
        <QueryProvider>
          {/* QueryProvider 안에 있어야 useCurrentUser(React Query)를 쓸 수 있다 */}
          <CurrentUserProvider>
            {children}
            <Toaster />
            {/* 방문 기록 — 로그인 사용자의 "오늘 왔다"를 하루 한 번 남긴다.
                재방문율은 지금부터 쌓지 않으면 소급 계산이 불가능하다.
                CurrentUserProvider 안쪽이어야 한다(로그인 상태를 읽는다). */}
            <VisitReporter />
            {/* 운영자 계정으로 로그인한 기기는 Clarity 녹화에서 뺀다(체험 계정은 demo 태그) */}
            <RecordingExclusionReporter />
            {/* 오늘의 문장 모달을 닫으면 돌아갈 페이지를 적어 둔다. 책 이야기(static) 등 다른 그룹 페이지에서도
                도착지를 확인해야 해서 루트에 둔다 */}
            <SentenceOriginTracker />
          </CurrentUserProvider>
        </QueryProvider>
        {/* GA4 — 측정 ID(NEXT_PUBLIC_GA_ID) 설정 시에만 로드 */}
        <GoogleAnalytics />
        <GaRouteTracker />
        <LoginOutcomeTracker />
        <Suspense fallback={null}>
          <SignupTracker />
        </Suspense>
        {/* Microsoft Clarity — 히트맵·세션 녹화. 프로젝트 ID(NEXT_PUBLIC_CLARITY_ID) 설정 시에만 로드.
            GA 가 "어디서 나갔나"를 세면, Clarity 는 "왜 나갔나"를 장면으로 보여 준다 */}
        <MicrosoftClarity />
        {/* 네이버 애널리틱스 — 네이버 검색 유입. 사이트 ID(NEXT_PUBLIC_NAVER_WA_ID) 설정 시에만 로드.
            페이지를 옮길 때마다 페이지뷰를 다시 보낸다(NaverPageviewTracker) */}
        <NaverAnalytics />
        {/* 자체 RUM — 실사용자 CWV를 우리 DB(quality_rum_samples)에 쌓아 품질
            대시보드에서 랩 수치와 나란히 본다. CrUX는 트래픽 임계 미달로 비어 있다.
            → apps/page0127/docs/rum-field-metrics.md */}
        <WebVitalsReporter />
        {/* 서비스워커 — 웹푸시 수신 + 홈 화면 앱의 오프라인 안내 (public/sw.js) */}
        <ServiceWorkerRegistrar />
        <PushOpenTracker />
        {/* Vercel Speed Insights — 같은 지표를 Vercel 대시보드로도 보낸다.
            조회 API가 없어 우리 DB로 못 가져오지만, 자체 RUM 수치를 대조할
            기준선으로 남겨 둔다(둘이 크게 어긋나면 우리 계측을 의심한다). */}
        <SpeedInsights />
        {/* Vercel Web Analytics — 페이지 조회수·방문자 수집 */}
        <Analytics />
      </body>
    </html>
  );
};

export default RootLayout;
