import { Suspense } from 'react';

import { JsonLd } from '@/shared/lib/seo/JsonLd';
import { buildShareMetadata } from '@/shared/lib/seo/shareMetadata';
import { buildFaqPageJsonLd } from '@/shared/lib/seo/structuredData';

import { LITTLE_PRINCE_BOOK, LITTLE_PRINCE_FAQ } from '@/entities/typing';
import { getTypingWork } from '@/entities/typing/content/works';

import { SignupTracker } from '@/features/onboarding/ui/SignupTracker';
import { getTypingState } from '@/features/typing/api/getTypingState';
import { readTypingResume } from '@/features/typing/model/typingResume';
import {
  LittlePrinceRoom,
  LoadingRoom,
} from '@/features/typing/ui/LittlePrinceRoom';
import { TypingBookIntro } from '@/features/typing/ui/TypingBookIntro';
import { TypingHero } from '@/features/typing/ui/TypingHero';
import { TypingOtherWorks } from '@/features/typing/ui/TypingOtherWorks';
import { TypingProgressCard } from '@/features/typing/ui/TypingProgressCard';
import { TypingRankingCard } from '@/features/typing/ui/TypingRankingCard';
import { TypingRankStrip } from '@/features/typing/ui/TypingRankStrip';
import { TypingRecommendation } from '@/features/typing/ui/TypingRecommendation';

import { StandaloneShell } from '@/widgets/StandaloneShell';

import type { Metadata } from 'next';

import paperStyles from './page.module.css';

/**
 * /typing/little-prince — 『어린 왕자』 온라인 필사 (HJ, 2026-11-25)
 *
 * 옛날 한글 타자 연습으로 쳐 보던 그 책을, 이번엔 필사로. 명문장만(기본) · 전문 이어 쓰기 · 장 고르기.
 * 바깥(머리글·소개·진행도·랭킹)은 page0127. 디자인 그대로, 가운데 필사 창 하나만 레트로 프로그램 모양이다.
 * 오늘의 문장(/sentence)처럼 사이트 GNB 없이 전용 머리글만 둔다 — 이 페이지만 써도 되는 형태.
 *
 * 진행도는 로그인한 계정만 남는다. 비회원도 쳐 볼 수 있고, 닉네임으로 타수 랭킹에는 오를 수 있다(HJ 2026-11-26).
 */
const PATH = '/typing/little-prince';
const LOGIN_HREF = `/login?next=${encodeURIComponent(PATH)}`;

const TITLE = '『어린 왕자』 온라인 필사 · 한글 타자 연습';
const DESCRIPTION =
  '『어린 왕자』를 한 쪽씩 따라 치는 온라인 필사이자 한글 긴 글 타자 연습이에요. 타수·정확도를 재고, 명문장만 짧게 쓰거나, 처음부터 이어 쓰거나, 장을 골라 쓸 수 있어요. 로그인하면 진행도와 랭킹이 남아요.';
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  // 탭 제목에만 서비스 이름을 붙인다(다른 페이지와 같은 꼬리표). 공유 제목은 아래 buildShareMetadata 가 TITLE 그대로 쓴다
  title: `${TITLE} | page0127.`,
  description: DESCRIPTION,
  keywords: [
    '어린 왕자 필사',
    '어린 왕자 온라인 필사',
    '어린왕자 필사',
    '어린왕자 온라인 필사',
    '온라인 필사',
    '필사 사이트',
    '타자 연습',
    '한글 타자 연습',
    '긴 글 타자 연습',
    '타수 측정',
    '어린 왕자',
    '생텍쥐페리',
  ],
  alternates: { canonical: PATH },
  // 그림은 같은 폴더 opengraph-image.tsx — openGraph 를 적으면 루트 그림이 지워진다
  ...buildShareMetadata({ path: PATH, title: TITLE, description: DESCRIPTION }),
};

/**
 * 구조화 데이터 — "이 페이지는 『어린 왕자』(Book)를 다루는 무료 웹 도구"라고 알린다.
 * FAQ 는 화면에 보이는 질문·답과 같은 배열(LITTLE_PRINCE_FAQ)을 쓴다.
 */
const pageJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: TITLE,
  url: `${siteUrl}${PATH}`,
  description: DESCRIPTION,
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Web',
  inLanguage: 'ko-KR',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
  about: {
    '@type': 'Book',
    name: '어린 왕자',
    alternateName: 'Le Petit Prince',
    author: { '@type': 'Person', name: '앙투안 드 생텍쥐페리' },
    datePublished: '1943',
    inLanguage: 'fr',
  },
};
const faqJsonLd = buildFaqPageJsonLd(LITTLE_PRINCE_FAQ);

const TITLE_PARTS = ['『어린 왕자』', '온라인 필사'] as const;

type PageProps = {
  searchParams: Promise<{
    resume?: string | string[];
    sheet?: string | string[];
  }>;
};
const work = getTypingWork('little-prince')!;

async function Practice({
  statePromise,
  searchParams,
}: PageProps & { statePromise: ReturnType<typeof getTypingState> }) {
  const [state, { resume, sheet }] = await Promise.all([
    statePromise,
    searchParams,
  ]);
  const doneKeys = state.records.map((r) => r.page_key);
  const initialResume = readTypingResume(work, resume, sheet, doneKeys);
  const rankedKeys = new Set(state.rankings.speed.map((row) => row.pageKey));
  const sheetTitles = Object.fromEntries(
    [...work.fullSheets, ...work.famousSheets]
      .filter((x) => rankedKeys.has(x.key))
      .map((x) => [x.key, x.title])
  );

  return (
    <>
      {initialResume && state.memberId && (
        <Suspense fallback={null}>
          <SignupTracker location='typing_result_login' />
        </Suspense>
      )}
      {/* 치기 전에 1~3위를 먼저 보여 준다(HJ 2026-11-26 A안). 표지 단추는 띠부터 보이게 여기로 내린다 */}
      <div id='typing-start' className='flex scroll-mt-6 flex-col gap-3'>
        <TypingRankStrip rows={state.rankings.speed} />
        <LittlePrinceRoom
          key={
            initialResume
              ? `${initialResume.mode}-${sheet ?? 'continue'}`
              : 'start'
          }
          memberId={state.memberId}
          rankOptIn={state.rankOptIn}
          initialDoneKeys={doneKeys}
          speedRanking={state.rankings.speed}
          initialResume={initialResume}
        />
      </div>

      {/* 랭킹 먼저, 진행도 다음(HJ 2026-11-26) */}
      <div className='grid gap-6 md:grid-cols-2'>
        <TypingRankingCard
          // 결과 창에서 순위 참여를 켜면 새로 고친 값으로 스위치를 다시 그린다
          key={String(state.rankOptIn)}
          sheetTitles={sheetTitles}
          memberId={state.memberId}
          rankOptIn={state.rankOptIn}
          rankings={state.rankings}
          loginHref={LOGIN_HREF}
        />
        <TypingProgressCard
          work={work}
          doneKeys={doneKeys}
          memberId={state.memberId}
        />
      </div>
    </>
  );
}

const TypingLittlePrincePage = ({ searchParams }: PageProps) => {
  // 순위와 내 기록이 도착하기 전에도 정지 표지와 시작 버튼을 보낸다.
  const statePromise = getTypingState(work.id);
  return (
    <StandaloneShell
      title='온라인 필사'
      titleHref='/typing/little-prince'
      loginHref={LOGIN_HREF}
      emphasizeLogin
      bodyClassName={`${paperStyles.paper} overflow-x-clip`}
    >
      <JsonLd data={pageJsonLd} />
      <JsonLd data={faqJsonLd} />
      {/* 바깥은 page-width(사이트 공통 여백), 안쪽 필사 칸은 max-w-5xl */}
      <main className='page-width pb-20 pt-8 sm:pt-12'>
        <div className='relative mx-auto flex w-full max-w-5xl flex-col gap-8'>
          <TypingHero
            targetId='typing-start'
            titleParts={TITLE_PARTS}
            sharePath={work.sharePath}
            summary={LITTLE_PRINCE_BOOK.summary}
            desc='그때 그 타자 연습처럼, 이번엔 필사로.'
            unit={work.unit}
            theme={work.theme}
            art={work.art?.hero}
          />

          <Suspense
            fallback={
              <>
                <div
                  id='typing-start'
                  className='flex scroll-mt-6 flex-col gap-3'
                >
                  <div
                    className='h-[100px] rounded-2xl bg-card sm:h-[46px]'
                    aria-hidden
                  />
                  <LoadingRoom />
                </div>
                <div aria-hidden className='h-[640px] md:h-[320px]' />
              </>
            }
          >
            <Practice statePromise={statePromise} searchParams={searchParams} />
          </Suspense>

          <TypingBookIntro book={LITTLE_PRINCE_BOOK} />

          <TypingRecommendation current='little-prince' />
          <TypingOtherWorks current='little-prince' />
        </div>
      </main>
    </StandaloneShell>
  );
};

export default TypingLittlePrincePage;
