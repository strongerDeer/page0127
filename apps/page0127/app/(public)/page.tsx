import { redirect } from 'next/navigation';

import { OFFICIAL_SOCIAL_URLS } from '@/shared/config/social';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { toPostLoginPath } from '@/shared/lib/auth/onboardingRedirect';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';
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
import { getProfileResult } from '@/entities/profile/api/getProfile';
import { toDisplayName } from '@/entities/profile/model/displayName';

import { SERVICE_TAGLINE } from '@/widgets/about/model/serviceIntro';
import { getHomeStories } from '@/widgets/home/api/getHomeStories';
import { getReaderShelf } from '@/widgets/home/api/getReaderShelf';
import { withHomeCoverBudget } from '@/widgets/home/api/withHomeCoverBudget';
import { pickCovers } from '@/widgets/home/model/reader';
import { HomeCover } from '@/widgets/home/ui/HomeCover';
import { HomeJournal } from '@/widgets/home/ui/HomeJournal';

import type { Metadata } from 'next';

// 홈의 표준 주소 — 공유 링크의 ?from=share 같은 꼬리가 붙어도 한 페이지로 센다.
// (루트 레이아웃에 두면 모든 하위 페이지가 홈을 원본으로 가리키게 돼서 여기로 옮겼다)
// languages(hreflang): 한국어 판 하나뿐이라 자기 자신만 가리킨다. 판이 늘면 여기에 추가.
export const metadata: Metadata = {
  alternates: { canonical: '/', languages: { 'ko-KR': '/' } },
};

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

function readJournal(memberId: string | null, profileUnavailable: boolean) {
  const shelf = profileUnavailable
    ? Promise.resolve(null)
    : getReaderShelf(memberId).catch((error) => {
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
  return { shelf, stories, events: getPublishedBookEvents() };
}

export default async function Home() {
  const user = await getCurrentUser();
  const lookup = user ? await getProfileResult(user.id) : null;
  const profile = lookup?.profile;
  const profileUnavailable = lookup?.ok === false;

  // 온보딩을 안 마친 사람은 아직 서재 주소가 없다 — 홈 버튼이 갈 곳이 없으니 온보딩부터
  if (lookup?.ok && (!profile?.username || !profile.onboarded_at)) {
    redirect(
      toPostLoginPath({
        username: profile?.username ?? null,
        onboardedAt: profile?.onboarded_at ?? null,
        next: null,
      })
    );
  }

  const member = profile?.username
    ? { username: profile.username, displayName: toDisplayName(profile) }
    : null;

  const journal = readJournal(user?.id ?? null, profileUnavailable);
  const [slides, cover] = await Promise.all([
    withHomeCoverBudget(getActiveHeroSlides([], Boolean(user)), []),
    withHomeCoverBudget(getActiveCover(), { style: 'default' }),
  ]);
  // 작성 중인 관리자 기본 문구는 노출하지 않는다.
  const belts = pickHomeBelts(slides).filter(
    ({ lines }) => lines?.join(' ') !== '새 배너 문구를 입력하세요'
  );
  const journalViewer = {
    username: member?.username ?? null,
    profileUnavailable,
    demo: isDemoUser(user),
  };
  return (
    <div className='break-keep bg-background'>
      <JsonLd data={webSiteJsonLd} />
      <JsonLd data={organizationJsonLd} />
      <HomeCover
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
}
