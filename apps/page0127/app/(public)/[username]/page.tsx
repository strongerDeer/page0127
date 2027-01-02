import { Suspense } from 'react';

import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ChevronRight } from 'lucide-react';

import { withSupabaseRenderDiagnostics } from '@/shared/config/supabase/renderDiagnostics';
import { createClient } from '@/shared/config/supabase/server';
import { getAdminEmails, isAdminEmail } from '@/shared/lib/admin/config';
import { checkUsageLimit } from '@/shared/lib/aiUsage';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { toKstDateKey } from '@/shared/lib/date';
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
import {
  canReadPrivateLibrary,
  getLibraryFollowRequest,
  getPrivateLibraryGoal,
} from '@/entities/profile/api/getLibraryAccess';
import { lookupProfileByUsername } from '@/entities/profile/api/getProfileByUsername';
import { getReadingGoalHistory } from '@/entities/profile/api/getReadingGoals';
import { toDisplayName } from '@/entities/profile/model/displayName';
import { isOfficialUsername } from '@/entities/profile/model/officialLibrary';
import { libraryRobots } from '@/entities/profile/model/searchIndexable';
import { getShelfQuotes } from '@/entities/quote';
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
import { LibraryTasteTestBadge } from '@/widgets/public-library/LibraryTasteTestBadge';
import {
  countNewBooksSinceAnalysis,
  resolveLibraryFeatureBanner,
} from '@/widgets/public-library/model/featureBanner';
import { libraryTaste } from '@/widgets/public-library/model/libraryTaste';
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
import { OwnerSection } from '@/widgets/public-library/OwnerSection';
import { PrivateLibraryProfile } from '@/widgets/public-library/PrivateLibraryProfile';
import { PublicLibraryContent } from '@/widgets/public-library/PublicLibraryContent';
import { PublicLibraryLoadError } from '@/widgets/public-library/PublicLibraryLoadError';
import { PublicLibrarySkeleton } from '@/widgets/public-library/PublicLibrarySkeleton';

import type { Profile } from '@/entities/profile/types';
import type { AuthUser } from '@/shared/lib/auth/getVerifiedUser';
import type { Metadata } from 'next';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
const ROUTE = '/[username]';

type PageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{
    year?: string | string[];
    section?: string;
    tab?: string;
    date?: string;
  }>;
};

const libraryRetryHref = async (
  username: string,
  searchParams: PageProps['searchParams']
) => {
  const path = `/${encodeURIComponent(username)}`;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const entry of [value].flat()) {
      if (entry !== undefined) query.append(key, entry);
    }
  }
  return query.size ? `${path}?${query}` : path;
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
  if (profile.library_is_private) {
    return {
      title,
      description: '승인된 팔로워만 볼 수 있는 서재예요.',
      alternates,
      robots: coverPageRobots({ index: false }),
    };
  }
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
  currentYear: number,
  books: ReturnType<typeof getLibraryBooksOrNull>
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
    books,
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
    tasteHistory,
    readerCard,
    showVisitorTasteTest:
      !viewerId ||
      Boolean(visitorResult && !visitorResult.error && !visitorResult.data),
  };
};

type LibraryHeaderData = ReturnType<typeof loadLibraryHeaderData>;

async function PublicTasteTestBadge({ ownerId, privateLibrary }: {
  ownerId: string;
  privateLibrary?: boolean;
}) {
  const result = await (privateLibrary
    ? getPublicTasteTestResult(ownerId, true)
    : getPublicTasteTestResult(ownerId)).catch(() => null);
  return result ? <LibraryTasteTestBadge result={result} /> : null;
}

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
  books,
  isOwnProfile,
}: {
  headerData: LibraryHeaderData;
  books: ReturnType<typeof getLibraryBooksOrNull>;
  isOwnProfile: boolean;
}) {
  const shelfBooks = await books;
  if (!shelfBooks) return null;
  const header = await headerData.catch(() => null);
  if (!header) return null;
  const { readerCard, showVisitorTasteTest } = header;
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
    return (
      <PublicLibraryLoadError
        message='서재 프로필을 불러오지 못했어요.'
        retryHref={await libraryRetryHref(username, searchParams)}
      />
    );
  }

  const { profile } = result;
  if (!profile) {
    notFound();
  }

  if (profile.library_is_private && currentUser?.id !== profile.id) {
    if (!currentUser || !(await canReadPrivateLibrary(profile.id))) {
      return (
        <PrivateLibraryProfile
          profile={profile}
          signedIn={Boolean(currentUser)}
          requested={currentUser ? await getLibraryFollowRequest(profile.id, currentUser.id) : false}
        />
      );
    }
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
  const now = new Date();
  const currentYear = getCurrentLibraryYear(now);
  const today = getSeoulToday(now);
  const books = getLibraryBooksOrNull(
    profile.id,
    currentUser?.id !== profile.id
  );
  const headerData = loadLibraryHeaderData(
    profile.id,
    currentUser?.id,
    currentYear,
    books
  );
  // 목록이 실패하면 헤더를 기다리는 소비처가 없을 수 있다.
  void headerData.catch(() => {});

  return (
    <>
      {currentUser ? (
        <Suspense fallback={null}>
          <SignedInLibraryBannerPreload
            headerData={headerData}
            books={books}
            isOwnProfile={currentUser.id === profile.id}
          />
        </Suspense>
      ) : (
        <LibraryBannerPreload image={PERSONALITY_TEASER_IMAGE} />
      )}
      <JsonLd data={profileJsonLd} />
      <Suspense fallback={<PublicLibrarySkeleton />}>
        <LibraryContent
          profile={profile.library_is_private
            ? { ...profile, reading_goal: await getPrivateLibraryGoal(profile.id) }
            : profile}
          currentUser={currentUser}
          username={username}
          searchParams={searchParams}
          currentYear={currentYear}
          today={today}
          headerData={headerData}
          bookList={books}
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
  today: string;
  headerData: LibraryHeaderData;
  bookList: ReturnType<typeof getLibraryBooksOrNull>;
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
  today,
  headerData,
  bookList,
}: LibraryContentProps) => {
  const isOwnProfile = currentUser?.id === profile.id;
  const isOfficialLibrary = isOfficialUsername(username);
  const privateCompleted = isOwnProfile || profile.library_is_private
    ? []
    : getPrivateCompletedBookRows(profile.id);
  const shelfBooks = await bookList;
  if (!shelfBooks) {
    return (
      <PublicLibraryLoadError
        message='책 목록을 불러오지 못했어요.'
        retryHref={await libraryRetryHref(username, searchParams)}
      />
    );
  }
  const privateCompletedBooks = await privateCompleted;

  // 데이터는 섹션별로 전송한다. 그림·문장·배지 조회가 책장 경계를 붙잡지 않는다.
  const supabase = createClient();
  const follow = supabase.then((client) =>
    getFollowSnapshot(client, profile.id, currentUser?.id ?? null)
  );
  const profileDetails = Promise.all([
    headerData,
    follow,
    isOwnProfile && currentUser
      ? supabase.then((client) =>
          Promise.all([
            client
              .from('books')
              .select('*', { count: 'exact', head: true })
              .eq('user_id', profile.id)
              .eq('status', 'completed')
              .not('rating', 'is', null),
            checkUsageLimit(client, currentUser.id, 'taste_analysis'),
            client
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
        )
      : null,
  ]).then(([header, followSnapshot, ownerTaste]) => {
    const [{ count }, { remaining }, { data: latestSelection }] =
      ownerTaste ?? [{ count: null }, { remaining: 0 }, { data: null }];
    const analyzableBookCount = count ?? 0;
    const lastAnalyzedCount =
      header.tasteHistory[0]?.analyzed_books_count ?? null;
    return {
      readerCard:
        header.readerCard ??
        libraryReaderCard(shelfBooks, currentYear, undefined),
      taste: libraryTaste(header.tasteHistory[0]),
      followSnapshot,
      showVisitorTasteTest: header.showVisitorTasteTest,
      analyzableBookCount,
      tasteAnalysisRemaining: remaining,
      newBooksSinceLastAnalysis:
        ownerTaste && lastAnalyzedCount !== null
          ? countNewBooksSinceAnalysis({
              currentRatedCount: analyzableBookCount,
              shelfRatedCountAtAnalysis:
                latestSelection?.preference_profile?.selection
                  ?.shelf_rated_count ?? null,
              analyzedBooksCount: lastAnalyzedCount,
            })
          : null,
    };
  });
  const badgeActivity = getBadgeActivity(profile.id);
  const firstTasteAnalysisAt = headerData.then(
    ({ tasteHistory }) => tasteHistory.at(-1)?.created_at ?? null
  );
  const sealedBadges = isOwnProfile || profile.library_is_private
    ? undefined
    : getSealedBadges(profile.id, shelfBooks, profile.reading_goal ?? null);
  const sentenceMonthCounts = isOwnProfile || profile.library_is_private
    ? undefined
    : getSentenceMonthCounts(profile.id);
  const readingGoals = isOwnProfile
    ? getReadingGoalHistory(profile.id)
    : undefined;
  const { year } = await searchParams;
  const shelfQuotes = isOwnProfile
    ? supabase.then((client) => getShelfQuotes(client, profile.id))
    : undefined;
  const reading = shelfBooks.filter((b) => b.status === 'reading' && b.isbn);
  const readingMaps =
    shelfQuotes && reading.length
      ? Promise.all([
          getPublishedStories().catch(() => []),
          shelfQuotes,
        ]).then(([stories, quotes]) => {
          const byIsbn = new Map<string, number>();
          for (const { isbn } of quotes ?? [])
            byIsbn.set(isbn, (byIsbn.get(isbn) ?? 0) + 1);
          return {
            links: readingMapLinks(reading, stories),
            counts: Object.fromEntries(
              reading.map((b) => [b.id, byIsbn.get(b.isbn) ?? 0])
            ),
          };
        })
      : undefined;
  const sentenceData =
    shelfQuotes
      ? supabase.then(async (client) => {
          const [draws, hasPool, saved] = await Promise.all([
            getDailySentences(client, profile.id),
            hasDailySentences(client),
            shelfQuotes,
          ]);
          const todaySentence =
            draws.find((sentence) => sentence.draw_date === today) ?? null;
          const todayBookId = todaySentence
            ? await getBookInfoId(client, todaySentence.isbn)
            : null;
          const counts: Record<string, number> = {};
          for (const { created_at } of saved ?? []) {
            const day = toKstDateKey(new Date(created_at));
            counts[day] = (counts[day] ?? 0) + 1;
          }
          return {
            counts,
            draws,
            todaySlot:
              hasPool || todaySentence ? (
                <DailySentenceCard
                  today={todaySentence}
                  todayBookHref={
                    todaySentence
                      ? sentenceBookHref(todaySentence, todayBookId)
                      : null
                  }
                />
              ) : null,
          };
        })
      : undefined;
  const growingRoom = (
    isOwnProfile
      ? canAccessGrowingLibrary(currentUser)
      : canViewGrowingLibrary(currentUser)
  ).then(async (open) => {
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
  });
  const recommendations = isOfficialLibrary
    ? loadRecommendationShelf().then(
        (result) =>
          result && {
            entries: result.entries,
            count: result.count,
            revision: isOwnProfile ? result.revision : undefined,
          }
      )
    : undefined;

  const completed = shelfBooks.filter(
    (book) => book.status === 'completed' && (isOwnProfile || book.is_public)
  );
  const { overallStats, maskedBooks, visitorRecordStats } =
    getLibraryRecordStats(
      completed,
      privateCompletedBooks,
      profile.id,
      currentYear
    );
  const allBooks = mergeByCompletedDate(shelfBooks, maskedBooks);
  const selectedYear = Array.isArray(year) ? year[0] : year;
  const books =
    !isOwnProfile && (selectedYear === undefined || selectedYear === 'all')
      ? packVisitorLibraryBooks(allBooks)
      : allBooks;

  // 소유자의 두 탭은 서로 기다리지 않고 전송한다. 방문자에게는 슬롯 자체를 만들지 않는다.
  const ownerTab = (section: 'taste' | 'notes') => (
    <Suspense fallback={<p role='status'>내 기록을 불러오고 있어요.</p>}>
      <OwnerSection
        section={section}
        username={username}
        owner={profile.id}
        books={shelfBooks}
        today={today}
        quotes={shelfQuotes}
        sentences={sentenceData}
      />
    </Suspense>
  );
  return (
    <PublicLibraryContent
      sectionSlot={
        isOwnProfile
          ? { taste: ownerTab('taste'), notes: ownerTab('notes') }
          : null
      }
      key={profile.id + ':' + (currentUser?.id ?? '')}
      profile={profile}
      username={username}
      recommendations={recommendations}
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
      profileDetails={profileDetails}
      tasteTestBadge={
        <Suspense fallback={null}>
          <PublicTasteTestBadge ownerId={profile.id} privateLibrary={profile.library_is_private} />
        </Suspense>
      }
      firstTasteAnalysisAt={firstTasteAnalysisAt}
      badgeActivity={badgeActivity}
      sealedBadges={sealedBadges}
      sentenceData={sentenceData}
      sentenceMonthCounts={sentenceMonthCounts}
      readingGoals={readingGoals}
      // 달력 바로 아래 완독 줄 오른쪽 — 문장 노트·주간 회상으로 가는 길.
      // 예전엔 패널 맨 아래 작은 회색 글씨라 잘 안 보였다(HJ, 2026-11-26)
      calendarSummaryLinks={
        isOwnProfile ? (
          <div className='flex items-center gap-4'>
            <Link
              href={`/${username}?section=notes#library-tabs`}
              className='inline-flex items-center gap-1.5 text-sm font-semibold text-text-strong hover:text-primary'
            >
              <CarrotSproutSvg className='h-3.5 w-[19px]' />
              문장 노트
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
