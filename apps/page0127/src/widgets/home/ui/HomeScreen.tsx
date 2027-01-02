import { OFFICIAL_SOCIAL_URLS } from '@/shared/config/social';
import { JsonLd } from '@/shared/lib/seo/JsonLd';
import {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
} from '@/shared/lib/seo/structuredData';

import { getActiveCover } from '@/entities/banner/api/getActiveCoverTheme';
import { getActiveHeroSlides } from '@/entities/banner/api/getActiveHeroSlides';
import {
  pickBeltStart,
  pickHomeBelts,
} from '@/entities/banner/lib/pickHomeBanner';
import { getStoryBooks } from '@/entities/book/api/getStoryBooks';
import { getPublishedBookEvents } from '@/entities/book-calendar/api/getBookEvents';

import { getTodaySentenceState } from '@/features/daily-sentence/api/getTodaySentenceState';

import { SERVICE_TAGLINE } from '@/widgets/about/model/serviceIntro';

import { getHomeStories } from '../api/getHomeStories';
import { getReaderShelf } from '../api/getReaderShelf';
import { withHomeReadBudget } from '../api/withHomeReadBudget';
import { pickCovers } from '../model/reader';
import { HomeCover } from './HomeCover';
import { HomeJournal } from './HomeJournal';

import type { HomeMember } from '@/widgets/about/model/member';

async function readSentenceAction() {
  'use server';
  return getTodaySentenceState();
}

const COVER_BUDGET_MS = 500;
const PUBLIC_JOURNAL_BUDGET_MS = 750;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

// 검색엔진용 사이트 정보(JSON-LD). 사이트 전체를 대표하므로 홈에만 둔다.
const webSiteJsonLd = buildWebSiteJsonLd({
  name: 'page0127.',
  url: siteUrl,
  // /about 정의 문장(SERVICE_DEFINITION)과 같은 원문을 쓴다 — 소개를 바꾸면 여기도 같이 바뀐다.
  description: SERVICE_TAGLINE,
});

// 브랜드 정보(JSON-LD) — sameAs로 공식 인스타그램 계정을 이 사이트와 같은 브랜드로 묶는다.
// logo는 구글 권장(112px 이상) 크기의 앱 아이콘을 쓴다.
const organizationJsonLd = buildOrganizationJsonLd({
  name: 'page0127.',
  url: siteUrl,
  logo: `${siteUrl}/brand/app-icon.png`,
  sameAs: OFFICIAL_SOCIAL_URLS,
});

const readJournal = (
  memberId: string | null,
  profileUnavailable: boolean,
  guestRenderUntil?: number
) => {
  const shelf = profileUnavailable
    ? Promise.resolve(null)
    : (guestRenderUntil === undefined
        ? getReaderShelf(memberId)
        : getReaderShelf(memberId, guestRenderUntil)
      ).catch((error) => {
        console.error('[home] 서재 조회 실패', error.message);
        return null;
      });
  const stories = Promise.all([
    getHomeStories().catch((error) => {
      console.error('[home] 책 이야기 조회 실패', error.message);
      return [];
    }),
    getStoryBooks().catch((error) => {
      console.error('[home] 관련 도서 조회 실패', error.message);
      return [];
    }),
  ]).then(([stories, entries]) => ({
    stories,
    covers: pickCovers(
      [],
      entries.map(({ book }) => book),
      3
    ),
  }));
  const events = getPublishedBookEvents();
  if (guestRenderUntil === undefined) return { shelf, stories, events };

  // ISR은 Suspense 아래의 내용까지 완성한 뒤 처음 응답한다.
  return {
    shelf: withHomeReadBudget(shelf, null, PUBLIC_JOURNAL_BUDGET_MS),
    stories: withHomeReadBudget(
      stories,
      { stories: [], covers: [] },
      PUBLIC_JOURNAL_BUDGET_MS
    ),
    events: withHomeReadBudget(events, [], PUBLIC_JOURNAL_BUDGET_MS),
  };
};

type HomeScreenProps = {
  member: HomeMember | null;
  memberId: string | null;
  profileUnavailable: boolean;
  demo: boolean;
  guestRenderUntil?: number;
};

export const renderHomeScreen = async ({
  member,
  memberId,
  profileUnavailable,
  demo,
  guestRenderUntil,
}: HomeScreenProps) => {
  const journal = readJournal(memberId, profileUnavailable, guestRenderUntil);
  const [slides, cover] = await Promise.all([
    withHomeReadBudget(
      getActiveHeroSlides([], Boolean(memberId)),
      [],
      COVER_BUDGET_MS
    ),
    withHomeReadBudget(getActiveCover(), { style: 'default' }, COVER_BUDGET_MS),
  ]);
  // 작성 중인 관리자 기본 문구는 노출하지 않는다.
  const belts = pickHomeBelts(slides).filter(
    ({ lines }) => lines?.join(' ') !== '새 배너 문구를 입력하세요'
  );
  const journalViewer = {
    username: member?.username ?? null,
    profileUnavailable,
    demo,
  };
  return (
    <div className='break-keep bg-background'>
      <JsonLd data={webSiteJsonLd} />
      <JsonLd data={organizationJsonLd} />
      <HomeCover
        readSentenceAction={readSentenceAction}
        member={member}
        profileUnavailable={profileUnavailable}
        belts={belts}
        start={pickBeltStart(belts.length)}
        cover={cover}
      />
      <div className='page-width !px-0'>
        <HomeJournal {...journalViewer} pending={journal} />
      </div>
    </div>
  );
};
