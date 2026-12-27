import { Suspense } from 'react';

import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ErrorBoundary } from '@repo/ui';
import { ChevronRight } from 'lucide-react';

import { withSupabaseRenderDiagnostics } from '@/shared/config/supabase/renderDiagnostics';
import { createClient } from '@/shared/config/supabase/server';
import { getAdminEmails, isAdminEmail } from '@/shared/lib/admin/config';
import { checkUsageLimit } from '@/shared/lib/aiUsage';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { OG_SIZE } from '@/shared/lib/og/theme';
import { coverPageRobots } from '@/shared/lib/seo/coverImageRobots';
import { JsonLd } from '@/shared/lib/seo/JsonLd';
import { buildProfilePageJsonLd } from '@/shared/lib/seo/structuredData';

import {
  getCurrentLibraryYear,
  getSeoulToday,
  mergeByCompletedDate,
} from '@/entities/book';
import { getPrivateCompletedBookRows } from '@/entities/book/api/getMaskedPrivateBooks';
import { getPublicShelfCounts } from '@/entities/book/api/getPublicShelfSummary';
import { countPublicCompatibilityBooks } from '@/entities/compatibility/model/analysisGate';
import {
  getBookInfoId,
  getDailySentences,
  hasDailySentences,
  sentenceBookHref,
} from '@/entities/daily-sentence';
import { getFollowSnapshot } from '@/entities/follow/api/getFollowSnapshot';
import { lookupProfileByUsername } from '@/entities/profile/api/getProfileByUsername';
import { getReadingGoals } from '@/entities/profile/api/getReadingGoals';
import { toDisplayName } from '@/entities/profile/model/displayName';
import { isOfficialUsername } from '@/entities/profile/model/officialLibrary';
import { libraryRobots } from '@/entities/profile/model/searchIndexable';
import { getSentenceMonthCounts } from '@/entities/quote/server';
import { getPublishedStories } from '@/entities/story/server';
import { getLibraryTasteHistory } from '@/entities/taste-analysis/api/getPublicTasteHistory';
import { PERSONALITY_TEASER_IMAGE } from '@/entities/taste-analysis/model/personalityImages';
import { getPublicTasteTestResult } from '@/entities/taste-test/server';

import { getBadgeActivity } from '@/features/badge/api/getBadgeActivity';
import { getSealedBadges } from '@/features/badge/api/getSealedBadges';
import { CarrotSproutSvg, DailySentenceCard } from '@/features/daily-sentence';
import { getPublishedRoomAppearance } from '@/features/growing-library/api/getPublishedRoomAppearance';
import { getRoomSnapshot } from '@/features/growing-library/api/getRoomSnapshot';
import {
  canAccessGrowingLibrary,
  canViewGrowingLibrary,
} from '@/features/growing-library/api/roomAccess';

import { bingoOwnerId } from '@/widgets/library/bingo/visibility';
import { readingMapLinks } from '@/widgets/library/readingMaps';
import { getLibraryBooksOrNull } from '@/widgets/public-library/api/getLibraryBooks';
import { getLibraryRecordStats } from '@/widgets/public-library/api/getLibraryRecordStats';
import { loadRecommendationShelf } from '@/widgets/public-library/api/getRecommendedCatalog';
import { getLibraryFeatureArtworkSrc } from '@/widgets/public-library/LibraryFeatureBanner';
import {
  countNewBooksSinceAnalysis,
  resolveLibraryFeatureBanner,
} from '@/widgets/public-library/model/featureBanner';
import {
  libraryReaderCard,
  toReaderCard,
} from '@/widgets/public-library/model/readerCard';
import {
  RECOMMENDATIONS_INTRO,
  RECOMMENDATIONS_OG_PATH,
  RECOMMENDATIONS_PATH,
  RECOMMENDATIONS_TITLE,
  resolveLibrarySpecialTabs,
} from '@/widgets/public-library/model/recommendedShelfView';
import { packVisitorLibraryBooks } from '@/widgets/public-library/model/visitorLibraryBooks';
import { PublicLibraryContent } from '@/widgets/public-library/PublicLibraryContent';
import { PublicLibraryLoadError } from '@/widgets/public-library/PublicLibraryLoadError';
import { PublicLibrarySkeleton } from '@/widgets/public-library/PublicLibrarySkeleton';
import { RandomQuoteCard } from '@/widgets/quote/ui/RandomQuoteCard';

import type { Profile } from '@/entities/profile/types';
import type { AuthUser } from '@/shared/lib/auth/getVerifiedUser';
import type { Metadata } from 'next';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
const ROUTE = '/[username]';

type PageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ year?: string | string[] }>;
};

/**
 * 공유했을 때 보이는 제목·설명.
 *
 * 이게 없으면 누구의 책장을 공유하든 카톡에 루트 레이아웃의 문구
 * ("page0127. - 책장을 보면, 그 사람이 보인다")가 똑같이 뜬다.
 * 링크를 받은 사람이 이게 누구 책장인지 알 수 없다는 뜻이다.
 *
 * 책장 요약·취향 이력은 세션을 읽지 않는 조회를 쓴다(opengraph-image.tsx 와 같은 이유 —
 * 미리보기는 링크를 받은 사람이 볼 것과 같아야 한다).
 * 프로필만은 아래 page 와 같은 lookupProfileByUsername 을 쓴다. 프로필은 누가 보든 같은
 * 공개 칸이라 결과가 같고, React cache() 덕에 page 의 조회와 합쳐져 DB 에 한 번만 간다.
 * OG 이미지 자체는 같은 폴더의 opengraph-image.tsx 가 파일 규칙으로 자동 연결한다.
 *
 * 없는 사용자면 여기서 notFound() 를 부른다 — 아래 페이지 본문이 아니라.
 * 이 세그먼트에는 loading.tsx 가 있어서, 본문이 실행될 때는 Next 가 이미
 * 뼈대 화면과 함께 200 헤더를 보낸 뒤다. 그 시점의 notFound() 는 화면만
 * 404 로 바꿀 뿐 상태 코드를 되돌리지 못해 **검색엔진이 없는 페이지를
 * 정상 페이지로 색인한다**(soft 404). generateMetadata 는 뼈대 전송 전에
 * 평가되므로 여기서 판정해야 진짜 404 가 나간다.
 */
const renderMetadata = async ({
  params,
  searchParams,
}: PageProps): Promise<Metadata> => {
  const { username } = await params;
  const result = await lookupProfileByUsername(username);

  if (result.status === 'unavailable') {
    return {
      title: '서재 | page0127.',
      robots: coverPageRobots({ index: false }),
    };
  }

  const { profile } = result;
  if (!profile) {
    notFound();
  }

  const name = toDisplayName(profile);
  const title = `${name}님의 서재 | page0127.`;
  const alternates = {
    canonical: `/${encodeURIComponent(username)}`,
    languages: { 'ko-KR': `/${encodeURIComponent(username)}` },
  };
  const robots = libraryRobots(profile);

  const isOfficialLibrary = isOfficialUsername(username);
  if (isOfficialLibrary) {
    const { year } = await searchParams;
    const selectedView = Array.isArray(year) ? year[0] : year;
    const { isRecommendationsView } = resolveLibrarySpecialTabs({
      isOfficialLibrary,
      isOwnProfile: false,
      year: selectedView,
    });
    if (isRecommendationsView) {
      const shareTitle = `${RECOMMENDATIONS_TITLE} | page0127.`;
      const description = RECOMMENDATIONS_INTRO;
      const image = {
        url: RECOMMENDATIONS_OG_PATH,
        type: 'image/png',
        alt: RECOMMENDATIONS_TITLE,
        ...OG_SIZE,
      };

      return {
        title,
        description,
        alternates,
        openGraph: {
          title: shareTitle,
          description,
          url: RECOMMENDATIONS_PATH,
          type: 'website',
          images: [image],
        },
        twitter: {
          card: 'summary_large_image',
          title: shareTitle,
          description,
          images: [image],
        },
        ...robots,
      };
    }
  }

  const [counts, tasteHistory] = await Promise.all([
    getPublicShelfCounts(profile.id),
    getLibraryTasteHistory(profile.id),
  ]);
  const { totalBooks } = counts;
  const { identity } = toReaderCard({
    ...counts,
    latestType: tasteHistory[0]?.personality_type,
  });

  // 공유 미리보기의 굵은 줄은 "어떤 독자인가"부터 — 카드 이미지의 명함과 같은 이름.
  // 페이지 제목(<title>)은 이름 그대로 둔다: 성향은 분석마다 바뀌어 검색 노출 제목이 흔들린다
  const shareTitle = identity ? `‘${identity.name}’ ${name}님의 서재` : title;
  // 한줄 소개를 쓴 사람은 그게 자기소개다 — 우리가 만든 문장보다 앞세운다
  const bio = profile.bio?.trim();
  // 0권이면 숫자를 쓰지 않는다 — "기록한 책 0권"은 초대가 아니라 빈 성적표로 읽힌다
  const shelfLine =
    totalBooks > 0
      ? `${name}님이 기록한 책 ${totalBooks}권`
      : `${name}님이 막 책장을 열었어요`;
  // 검색 결과 소개 문장 — 80~150자를 목표로 "여기서 무엇을 볼 수 있나"를 한 문장 덧붙인다
  // (Bing "meta description too short" 2026-11-27, 예전엔 35~50자)
  const description = bio
    ? `${bio} — ${shelfLine}. 어떤 책을 읽어 왔는지 page0127. 책장에서 둘러보세요.`
    : totalBooks > 0
      ? `${shelfLine}이 꽂힌 책장이에요. 어떤 책을 읽어 왔는지, 어떤 독서 취향을 가졌는지 앱 설치 없이 링크 하나로 둘러보세요. 책장을 보면, 그 사람이 보입니다.`
      : `${shelfLine}. 읽은 책이 한 권씩 꽂히면 이 책장에 쌓여요. page0127.에서는 앱 설치 없이 링크 하나로 누구의 책장이든 구경할 수 있어요.`;

  return {
    title,
    description,
    alternates,
    openGraph: { title: shareTitle, description, type: 'profile' },
    twitter: { card: 'summary_large_image', title: shareTitle, description },
    // 주인이 "검색엔진에 내 서재 보이기"를 끄면 noindex (설정 화면, 기본 켜짐)
    ...robots,
  };
};

const loadLibraryHeaderData = async (
  ownerId: string,
  viewerId: string | undefined,
  currentYear: number
) => {
  const isOwnProfile = viewerId === ownerId;
  const visitorTasteTest =
    viewerId && !isOwnProfile
      ? createClient().then((supabase) =>
          supabase
            .from('taste_test_results')
            .select('id')
            .eq('user_id', viewerId)
            .limit(1)
            .maybeSingle()
        )
      : null;
  const [shelfBooks, tasteHistory, visitorResult] = await Promise.all([
    getLibraryBooksOrNull(ownerId, !isOwnProfile),
    getLibraryTasteHistory(ownerId),
    visitorTasteTest,
  ]);
  const readerCard = shelfBooks
    ? libraryReaderCard(
        shelfBooks,
        currentYear,
        tasteHistory[0]?.personality_type
      )
    : null;
  return {
    shelfBooks,
    tasteHistory,
    readerCard,
    showVisitorTasteTest:
      !viewerId ||
      Boolean(visitorResult && !visitorResult.error && !visitorResult.data),
  };
};

type LibraryHeaderData = ReturnType<typeof loadLibraryHeaderData>;

function LibraryBannerPreload({ image }: { image: string }) {
  return (
    <link
      rel='preload'
      as='image'
      href={getLibraryFeatureArtworkSrc(image)}
      fetchPriority='high'
    />
  );
}

async function SignedInLibraryBannerPreload({
  headerData,
  isOwnProfile,
}: {
  headerData: LibraryHeaderData;
  isOwnProfile: boolean;
}) {
  const { shelfBooks, readerCard, showVisitorTasteTest } = await headerData;
  if (!shelfBooks) return null;
  const banner = resolveLibraryFeatureBanner({
    isOwnProfile,
    isSignedIn: true,
    compatibilityBookCount: isOwnProfile
      ? 0
      : countPublicCompatibilityBooks(shelfBooks),
    showVisitorTasteTest,
    identityName: readerCard?.identity?.name,
  });
  return banner && <LibraryBannerPreload image={banner.image} />;
}

/**
 * 서재 페이지 (Server Component)
 *
 * **존재 확인만 여기서 하고, 무거운 조회는 Suspense 안으로 미룬다.**
 *
 * 예전에는 이 세그먼트에 loading.tsx 가 있었다. 그러면 Next 가 뼈대 화면을
 * 먼저 보내면서 200 헤더를 확정해버려, 뒤늦게 notFound() 를 불러도 상태 코드가
 * 200 으로 남았다 — 화면은 "찾을 수 없습니다"인데 서버는 정상이라고 답하는
 * soft 404 다. 검색엔진은 상태 코드를 믿으므로 없는 책장이 색인된다.
 * (generateMetadata 에서 notFound() 를 불러도 마찬가지였다 — 실측으로 확인)
 *
 * 그래서 구조를 뒤집었다:
 *   1. 프로필 조회(가볍다) → 없으면 notFound() → 여기서 404 가 확정된다
 *   2. 나머지(책 목록·통계·분석 이력)는 아래 LibraryContent 에서 조회하고
 *      Suspense 로 감싼다 → 스켈레톤은 그대로 보이고 스트리밍도 유지된다
 */
const renderLibraryPage = async ({ params, searchParams }: PageProps) => {
  const { username } = await params;

  const [result, currentUser] = await Promise.all([
    lookupProfileByUsername(username),
    getCurrentUser(),
  ]);

  if (result.status === 'unavailable') {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(await searchParams)) {
      for (const entry of [value].flat()) {
        if (entry !== undefined) query.append(key, entry);
      }
    }
    const href = query.size
      ? `/${encodeURIComponent(username)}?${query}`
      : `/${encodeURIComponent(username)}`;
    return (
      <PublicLibraryLoadError
        message='서재 프로필을 불러오지 못했어요.'
        retryHref={href}
      />
    );
  }

  const { profile } = result;
  if (!profile) {
    notFound();
  }

  // 공개 서재 = 한 사람의 프로필 페이지 — 화면에 보이는 이름·소개·사진만 넣는다.
  // Suspense 밖(프로필만 읽은 시점)에 두어 첫 HTML 에 바로 실린다
  const name = toDisplayName(profile);
  const profileJsonLd = buildProfilePageJsonLd({
    name,
    username,
    description: profile.bio?.trim() || `${name}님의 서재`,
    url: `${siteUrl}/${encodeURIComponent(username)}`,
    image: profile.photo_url,
  });
  const currentYear = getCurrentLibraryYear();
  const headerData = loadLibraryHeaderData(
    profile.id,
    currentUser?.id,
    currentYear
  );

  return (
    <>
      {currentUser ? (
        <Suspense fallback={null}>
          <SignedInLibraryBannerPreload
            headerData={headerData}
            isOwnProfile={currentUser.id === profile.id}
          />
        </Suspense>
      ) : (
        <LibraryBannerPreload image={PERSONALITY_TEASER_IMAGE} />
      )}
      <JsonLd data={profileJsonLd} />
      <Suspense fallback={<PublicLibrarySkeleton />}>
        <LibraryContent
          profile={profile}
          currentUser={currentUser}
          username={username}
          searchParams={searchParams}
          currentYear={currentYear}
          headerData={headerData}
        />
      </Suspense>
    </>
  );
};

type LibraryContentProps = {
  profile: Profile;
  currentUser: AuthUser | null;
  username: string;
  searchParams: PageProps['searchParams'];
  currentYear: number;
  headerData: LibraryHeaderData;
};

/**
 * 서재 본문 — 실제 데이터 조회는 전부 여기서 한다.
 * 위 Suspense 경계 안이라 이 컴포넌트가 늦어도 상태 코드에는 영향이 없다.
 */
const renderLibraryContent = async ({
  profile,
  currentUser,
  username,
  searchParams,
  currentYear,
  headerData,
}: LibraryContentProps) => {
  const supabase = await createClient();
  // 속도 계산의 "오늘" — 서버에서 한 번 정해 내려야 SSR/CSR 결과가 같다
  const today = getSeoulToday();

  const isOwnProfile = currentUser?.id === profile.id;
  const isOfficialLibrary = isOfficialUsername(username);
  // 배지는 취향 섹션에서 쓰므로 로그아웃 방문자의 첫 화면은 이 응답을 기다리지 않는다.
  const badgeActivity = getBadgeActivity(profile.id);
  // 방문자용 월별 개수는 미리 조회하되 달력 하단만 이 결과를 기다린다.
  const sentenceMonthCounts = isOwnProfile
    ? undefined
    : getSentenceMonthCounts(profile.id);

  // 책 목록을 읽는 동안 소유자에게만 필요한 분석 상태도 함께 가져온다.
  const ownerTaste =
    isOwnProfile && currentUser
      ? Promise.all([
          supabase
            .from('books')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', profile.id)
            .eq('status', 'completed')
            .not('rating', 'is', null),
          checkUsageLimit(supabase, currentUser.id, 'taste_analysis'),
          // 공개 이력은 분석 시점의 평가 권수를 제공하지 않는다.
          supabase
            .from('taste_analyses')
            .select('preference_profile')
            .eq('user_id', profile.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle<{
              preference_profile: {
                selection?: { shelf_rated_count?: number };
              } | null;
            }>(),
        ])
      : null;

  // 취향 이력은 방문자도 본다 — 공개해도 되는 칸만 주는 RPC 라 주인·방문자가 같은 조회를 쓴다
  // 팔로우 숫자·여부도 같이 읽는다 — 브라우저가 따로 부르면 새로고침마다 숫자가 '–' 로 깜빡인다
  // 방문자에게는 비공개 완독 책도 "북커버 씌운 책"으로 꽂는다 — 무슨 책인지는 가리고
  // 권수만 맞춘다(HJ, 2026-11-04). 주인은 책 목록에 비공개 책도 함께 받는다.
  const [
    { shelfBooks, tasteHistory, readerCard, showVisitorTasteTest },
    privateCompletedBooks,
    followSnapshot,
    sentenceDraws,
    hasSentencePool,
    readingGoals,
    publicTasteTest,
    ownerTasteData,
    growingRoom,
    recommendations,
  ] = await Promise.all([
    headerData,
    isOwnProfile ? Promise.resolve([]) : getPrivateCompletedBookRows(profile.id),
    getFollowSnapshot(supabase, profile.id, currentUser?.id ?? null),
    // 오늘의 문장은 나만 본다(HJ, 2026-11-09) — 방문자면 조회하지 않는다
    isOwnProfile
      ? getDailySentences(supabase, profile.id)
      : Promise.resolve([]),
    isOwnProfile ? hasDailySentences(supabase) : Promise.resolve(false),
    // 연도별 추이의 목표는 주인에게만 그린다(HJ, 2026-11-24) — 방문자면 조회하지 않는다
    isOwnProfile ? getReadingGoals(profile.id) : Promise.resolve([]),
    // 주인이 공개로 둔 성향 테스트 최근 결과 하나 — 명함 숫자 줄의 작은 칩(HJ 12/3)
    getPublicTasteTestResult(profile.id),
    ownerTaste,
    // 자라는 서재 입구 카드 — 공개 스위치(roomAccess.ts)에 따라: 12/26부터 모두에게 공개.
    // 열 수 있으면 주인이 고른 스타일(블루·브라운)과 저장해 둔 내 방 사진을 받아 카드 그림을 고른다.
    (isOwnProfile ? canAccessGrowingLibrary(currentUser) : canViewGrowingLibrary(currentUser)).then(
      async (open) => {
        if (!open) return null;
        const [appearance, snapshot] = await Promise.all([
          getPublishedRoomAppearance(profile.id),
          getRoomSnapshot(profile.id),
        ]);
        return {
          style: appearance.style,
          snapshot: snapshot.urls,
          started: appearance.avatar !== null,
        };
      }
    ),
    isOfficialLibrary ? loadRecommendationShelf() : null,
    currentUser ? badgeActivity : undefined,
  ]);

  if (!shelfBooks || !readerCard) {
    return <PublicLibraryLoadError message='책 목록을 불러오지 못했어요.' />;
  }

  // 비공개 책으로 받은 배지 — 방문자 화면을 기다리게 하지 않고 배지 자리만 이어서 채운다
  const sealedBadges = isOwnProfile
    ? undefined
    : getSealedBadges(profile.id, shelfBooks, profile.reading_goal ?? null);

  const todaySentence =
    sentenceDraws.find((sentence) => sentence.draw_date === today) ?? null;
  const [todayBookId, publishedStories] = await Promise.all([
    todaySentence ? getBookInfoId(supabase, todaySentence.isbn) : null,
    ownerTasteData &&
    shelfBooks.some((book) => book.status === 'reading' && book.isbn)
      ? getPublishedStories().catch(() => [])
      : [],
  ]);
  const todayBookHref = todaySentence
    ? sentenceBookHref(todaySentence, todayBookId)
    : null;
  const completed = shelfBooks.filter(
    (book) => book.status === 'completed' && (isOwnProfile || book.is_public)
  );
  const { overallStats, maskedBooks, visitorRecordStats } = getLibraryRecordStats(
    completed,
    privateCompletedBooks,
    profile.id,
    currentYear
  );
  const allBooks = mergeByCompletedDate(shelfBooks, maskedBooks);
  const { year } = await searchParams;
  const selectedYear = Array.isArray(year) ? year[0] : year;
  const books =
    !isOwnProfile && (selectedYear === undefined || selectedYear === 'all')
      ? packVisitorLibraryBooks(allBooks)
      : allBooks;

  // 소유자 전용 데이터 — 방문자면 아예 조회하지 않는다
  let analyzableBookCount = 0;
  let newBooksSinceLastAnalysis: number | null = null;
  let tasteAnalysisRemaining = 0;
  let readingMaps;

  if (ownerTasteData) {
    const [{ count }, { remaining }, { data: latestSelection }] =
      ownerTasteData;
    readingMaps = readingMapLinks(shelfBooks, publishedStories);

    analyzableBookCount = count ?? 0;
    tasteAnalysisRemaining = remaining;

    // RPC 는 주인에게만 권수를 채워 준다 — 여기는 주인 분기라 null 이면 RPC 가 세션을 못 본 것
    const lastAnalyzedCount = tasteHistory[0]?.analyzed_books_count ?? null;
    if (lastAnalyzedCount !== null) {
      // 이전에는 completed_date(date)를 created_at(timestamptz)와 직접 비교했다.
      // 타입이 어긋나는 데다, 과거에 읽은 책을 오늘 등록하면 새 기록으로 세지 않았다.
      // → 총량 차이로 세면 '읽고싶어요로 담아둔 책을 나중에 완독'하는 흐름도 잡힌다.
      //
      // 기준점이 analyzed_books_count(최대 50)이던 때는 55권 넘는 서재가
      // 방금 분석해도 늘 "새 책 5권 이상"이었다(2026-11-29 HJ). 지금은 분석이
      // 저장한 shelf_rated_count 를 쓰고, 그 값이 없는 옛 분석만 예전 근사로 돌아간다.
      //
      // 알려진 한계(수용): 책 삭제·별점 제거는 현재 총량만 줄여 델타가 실제보다
      // 작아질 수 있다. 다음 분석 한 번이면 기준점이 현재 총량으로 맞춰진다.
      newBooksSinceLastAnalysis = countNewBooksSinceAnalysis({
        currentRatedCount: analyzableBookCount,
        shelfRatedCountAtAnalysis:
          latestSelection?.preference_profile?.selection?.shelf_rated_count ??
          null,
        analyzedBooksCount: lastAnalyzedCount,
      });
    }
  }

  return (
    <PublicLibraryContent
      profile={profile}
      username={username}
      recommendationEntries={recommendations?.entries}
      recommendationCount={recommendations?.count}
      recommendationRevision={
        isOwnProfile ? recommendations?.revision : undefined
      }
      isOwnProfile={isOwnProfile}
      growingRoom={growingRoom}
      currentUserId={currentUser?.id}
      bingoOwnerId={bingoOwnerId(currentUser, profile.id)}
      // 화면 표시용 판정일 뿐이다 — 실제 권한은 /api/library/loan-status 가 다시 확인한다.
      // 키가 없으면 버튼을 아예 그리지 않는다
      canCheckLibrary={
        isOwnProfile &&
        Boolean(process.env.DATA4LIBRARY_AUTH_KEY) &&
        isAdminEmail(currentUser?.email, getAdminEmails())
      }
      books={books}
      readingMaps={readingMaps}
      overallStats={overallStats}
      visitorRecordStats={visitorRecordStats}
      currentYear={currentYear}
      today={today}
      analyzableBookCount={analyzableBookCount}
      newBooksSinceLastAnalysis={newBooksSinceLastAnalysis}
      readerCard={readerCard}
      analysisHistory={tasteHistory.slice(0, 1)}
      firstTasteAnalysisAt={tasteHistory.at(-1)?.created_at ?? null}
      publicTasteTest={publicTasteTest}
      showVisitorTasteTest={showVisitorTasteTest}
      tasteAnalysisRemaining={tasteAnalysisRemaining}
      badgeActivity={badgeActivity}
      sealedBadges={sealedBadges}
      followSnapshot={followSnapshot}
      sentenceDraws={sentenceDraws}
      sentenceMonthCounts={sentenceMonthCounts}
      readingGoals={readingGoals}
      // 새 소식·연말 응원 카드는 서재에서 뺐다 — 서재 위에 카드가 너무 쌓여서 알림으로 옮겼다
      // (HJ 2026-12-05, /api/cron/daily-notices 의 service_notice·year_cheer)
      // 서재 위쪽 카드 셋(오늘의 문장·주간 회상·내가 모은 문장)은 독서 캘린더 패널로 옮겼다(HJ B안, 2026-11-10).
      // 오늘의 문장 — 오늘 칸 패널. 풀이 비었고 오늘 펼친 것도 없으면 넣지 않는다
      calendarTodaySlot={
        isOwnProfile && (hasSentencePool || todaySentence) ? (
          <DailySentenceCard
            today={todaySentence}
            todayBookHref={todayBookHref}
          />
        ) : null
      }
      // 패널 맨 아래 — 내가 모은 문장 하나(나만 보기)
      calendarFooterSlot={
        isOwnProfile ? (
          <ErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <RandomQuoteCard username={username} />
            </Suspense>
          </ErrorBoundary>
        ) : null
      }
      // 달력 바로 아래 완독 줄 오른쪽 — 문장 서랍·주간 회상으로 가는 길.
      // 예전엔 패널 맨 아래 작은 회색 글씨라 잘 안 보였다(HJ, 2026-11-26)
      calendarSummaryLinks={
        isOwnProfile ? (
          <div className='flex items-center gap-4'>
            <Link
              href={`/${username}/quotes`}
              className='inline-flex items-center gap-1.5 text-sm font-semibold text-text-strong hover:text-primary'
            >
              <CarrotSproutSvg className='h-3.5 w-[19px]' />
              문장 서랍
              <ChevronRight aria-hidden className='size-3.5' />
            </Link>
            <Link
              href='/books/recap'
              className='inline-flex items-center gap-0.5 text-sm font-medium text-text-subtle hover:text-text-strong'
            >
              주간 회상
              <ChevronRight aria-hidden className='size-3.5' />
            </Link>
          </div>
        ) : null
      }
    />
  );
};

export function generateMetadata(props: PageProps): Promise<Metadata> {
  return withSupabaseRenderDiagnostics(ROUTE, 'metadata', () =>
    renderMetadata(props)
  );
}

function LibraryContent(props: LibraryContentProps) {
  return withSupabaseRenderDiagnostics(ROUTE, 'content', () =>
    renderLibraryContent(props)
  );
}

export default function LibraryPage(props: PageProps) {
  return withSupabaseRenderDiagnostics(ROUTE, 'page', () =>
    renderLibraryPage(props)
  );
}
