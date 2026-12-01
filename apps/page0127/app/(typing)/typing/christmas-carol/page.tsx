import Link from 'next/link';

import { JsonLd } from '@/shared/lib/seo/JsonLd';
import { buildShareMetadata } from '@/shared/lib/seo/shareMetadata';
import { buildFaqPageJsonLd } from '@/shared/lib/seo/structuredData';

import { CHRISTMAS_CAROL_BOOK, CHRISTMAS_CAROL_FAQ } from '@/entities/typing';
import {
  CHRISTMAS_CAROL_PATH,
  christmasCarolLangs,
  getTypingWork,
} from '@/entities/typing/content/works';

import {
  TypingBookIntro,
  TypingHero,
  TypingOtherWorks,
  TypingProgressCard,
  TypingRankingCard,
  TypingRankStrip,
  TypingRoom,
} from '@/features/typing';
import { getTypingState } from '@/features/typing/api/getTypingState';

import { StandaloneShell } from '@/widgets/StandaloneShell';

import type { TypingLang } from '@/entities/typing';
import type { Metadata } from 'next';

import paperStyles from './page.module.css';

/**
 * /typing/christmas-carol — 『크리스마스 캐럴』 1장 온라인 필사 (HJ, 2026-12-01)
 *
 * 어린 왕자 필사와 같은 화면(TypingRoom)에 작품만 바꿔 넣는다. 1장 「말리의 유령」을 장면 4개로 나눴다.
 * 영어 원문(영타)과 한국어 번역(한타)을 이 한 주소에서 고른다(?lang=en | ko, HJ A안).
 * 한타·영타는 타수 기준이 달라 진행도·랭킹을 언어별로 따로 낸다(작품 id christmas-carol-en / -ko).
 * 한국어 번역은 page0127.이 직접 옮겼다(12/1) — 기본은 한글, 아직 없는 언어 단추는 "준비 중"으로 보인다.
 */
const PATH = CHRISTMAS_CAROL_PATH;

const TITLE = '『크리스마스 캐럴』 온라인 필사 · 한글·영어 타자 연습';
const DESCRIPTION =
  '찰스 디킨스 『크리스마스 캐럴』 1장 「말리의 유령」을 한글 번역이나 영어 원문으로 한 쪽씩 따라 치는 온라인 필사예요. 타수·정확도를 재고, 명문장만 짧게 쓰거나 장면을 골라 쓸 수 있어요. 로그인하면 진행도와 랭킹이 남아요.';
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  title: `${TITLE} | page0127.`,
  description: DESCRIPTION,
  keywords: [
    '크리스마스 캐럴 필사',
    '크리스마스 캐럴 온라인 필사',
    '스크루지 필사',
    '한글 타자 연습',
    '영어 필사',
    '영어 원문 필사',
    '영어 타자 연습',
    '영타 연습',
    '긴 글 영어 타자 연습',
    '온라인 필사',
    'A Christmas Carol',
    '찰스 디킨스',
    '크리스마스 캐럴',
  ],
  // ?lang= 은 같은 글의 다른 언어 판 — 검색엔진에는 주소 하나로 알린다
  alternates: { canonical: PATH },
  // 그림은 같은 폴더 opengraph-image.tsx — openGraph 를 적으면 루트 그림이 지워진다
  ...buildShareMetadata({ path: PATH, title: TITLE, description: DESCRIPTION }),
};

/** 구조화 데이터 — "이 페이지는 『크리스마스 캐럴』(Book)을 다루는 무료 웹 도구" */
const pageJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: TITLE,
  url: `${siteUrl}${PATH}`,
  description: DESCRIPTION,
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Web',
  inLanguage: ['ko-KR', 'en'],
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
  about: {
    '@type': 'Book',
    name: '크리스마스 캐럴',
    alternateName: 'A Christmas Carol',
    author: { '@type': 'Person', name: '찰스 디킨스' },
    datePublished: '1843',
    inLanguage: 'en',
  },
};
const faqJsonLd = buildFaqPageJsonLd(CHRISTMAS_CAROL_FAQ);

const TITLE_PARTS = ['『크리스마스 캐럴』', '온라인 필사'] as const;
// 제목 위 작은 원서 제목(HJ 12/1) — 영어 원문 필사라는 게 한눈에 보이게
const OVERLINE = 'A Christmas Carol · Charles Dickens, 1843';
const LANG_LABELS: Record<TypingLang, string> = {
  en: 'English 영어 원문',
  ko: '한글 번역',
};

const TypingChristmasCarolPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) => {
  const langs = christmasCarolLangs();
  const asked = (await searchParams).lang;
  // 고를 수 있는 언어만 받는다. 기본은 한국어가 열리면 한글, 그 전엔 영어
  const lang: TypingLang =
    asked === 'en' || asked === 'ko'
      ? langs.includes(asked)
        ? asked
        : langs[0]
      : langs[0];
  const work = getTypingWork(`christmas-carol-${lang}`)!;
  const loginHref = `/login?next=${encodeURIComponent(work.sharePath)}`;

  const state = await getTypingState(work.id);
  const doneKeys = state.records.map((r) => r.page_key);
  const sheetTitles = Object.fromEntries(
    [...work.fullSheets, ...work.famousSheets].map((x) => [x.key, x.title])
  );

  return (
    <StandaloneShell
      title='온라인 필사'
      loginHref={loginHref}
      emphasizeLogin
      bodyClassName={`${paperStyles.paper} overflow-x-clip`}
    >
      <JsonLd data={pageJsonLd} />
      <JsonLd data={faqJsonLd} />
      <main className='mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pb-20 pt-8 sm:px-6 sm:pt-12'>
        <TypingHero
          targetId='typing-start'
          titleParts={TITLE_PARTS}
          overline={OVERLINE}
          sharePath={work.sharePath}
          desc={
            lang === 'ko'
              ? '스크루지의 크리스마스이브를, 한글 번역으로.'
              : '스크루지의 크리스마스이브를, 영어 원문으로.'
          }
          unit={work.unit}
          theme={work.theme}
          art={work.art?.hero}
        />

        <div id='typing-start' className='flex scroll-mt-6 flex-col gap-3'>
          {/* 언어 고르기 — 주소(?lang=)로 바꾼다. 진행도·랭킹이 언어마다 달라 서버가 다시 그린다 */}
          <nav
            aria-label='필사 언어'
            className='flex flex-wrap items-center gap-2 text-sm'
          >
            {(['ko', 'en'] as const).map((l) => {
              const open = langs.includes(l);
              const current = l === lang;
              const base =
                'inline-flex items-center gap-1 rounded-full border px-4 py-1.5 font-bold';
              if (!open)
                return (
                  <span
                    key={l}
                    aria-disabled='true'
                    className={`${base} border-line-soft text-text-subtle/70`}
                  >
                    {LANG_LABELS[l]}
                    <small className='font-normal'>준비 중</small>
                  </span>
                );
              return (
                <Link
                  key={l}
                  href={`${PATH}?lang=${l}`}
                  scroll={false}
                  replace
                  aria-current={current ? 'page' : undefined}
                  className={`${base} ${
                    current
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-line-soft bg-card text-text-body hover:bg-accent'
                  }`}
                >
                  {LANG_LABELS[l]}
                </Link>
              );
            })}
          </nav>
          <TypingRankStrip rows={state.rankings.speed} />
          <TypingRoom
            // 언어를 바꾸면 쪽 목록이 통째로 바뀐다 — 치던 상태를 새로 시작한다
            key={work.id}
            work={work}
            memberId={state.memberId}
            rankOptIn={state.rankOptIn}
            initialDoneKeys={doneKeys}
            speedRanking={state.rankings.speed}
          />
        </div>

        <div className='grid gap-6 md:grid-cols-2'>
          <TypingRankingCard
            key={`${work.id}-${String(state.rankOptIn)}`}
            sheetTitles={sheetTitles}
            memberId={state.memberId}
            rankOptIn={state.rankOptIn}
            rankings={state.rankings}
            loginHref={loginHref}
          />
          <TypingProgressCard
            work={work}
            doneKeys={doneKeys}
            memberId={state.memberId}
            loginHref={loginHref}
          />
        </div>

        <TypingBookIntro book={CHRISTMAS_CAROL_BOOK} />

        <TypingOtherWorks current='christmas-carol' />
      </main>
    </StandaloneShell>
  );
};

export default TypingChristmasCarolPage;
