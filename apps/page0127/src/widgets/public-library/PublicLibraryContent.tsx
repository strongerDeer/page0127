'use client';

import {
  Suspense,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { ErrorBoundary, PageContainer } from '@repo/ui';

import { PrivateBookRecordingGuard } from '@/shared/lib/analytics/PrivateBookRecordingGuard';
import { watchLibraryChanges } from '@/shared/lib/libraryRevision';

import {
  calculateBookStats,
  dedupeReadings,
  filterBooksByLibraryYear,
  getLibraryYears,
  resolveDefaultLibraryYear,
  resolveGoalTarget,
} from '@/entities/book';
import { countPublicCompatibilityBooks } from '@/entities/compatibility/model/analysisGate';
import { isOfficialUsername } from '@/entities/profile/model/officialLibrary';
import { TASTE_ANALYSIS_MIN_BOOKS } from '@/entities/taste-analysis/model/analysisGate';

import { useRepairMissingSpines } from '@/features/book/model/useRepairMissingSpines';
import {
  MY_ROOM_PATH,
  publicRoomPath,
} from '@/features/growing-library/model/roomPath';
import { RoomPreviewCard } from '@/features/growing-library/ui/RoomPreviewCard';
import {
  isJanuaryReadingGoalVisit,
  needsJanuaryReadingGoal,
} from '@/features/profile/model/januaryReadingGoal';
import {
  pickUnratedCompleted,
  toRatingNudge,
} from '@/features/rating-nudge/model/ratingNudge';

import { DeferredLibrarySection } from '@/widgets/library/DeferredLibrarySection';
import { resolveLibrarySection } from '@/widgets/library/libraryNavigation';
import {
  type LibrarySentenceData,
  LibraryView,
} from '@/widgets/library/LibraryView';

import { pickFanCovers } from './model/fanCovers';
import {
  RECOMMENDATIONS_PATH,
  RECOMMENDATIONS_TITLE,
  RECOMMENDATIONS_VIEW,
  resolveLibrarySpecialTabs,
} from './model/recommendedShelfView';
import {
  excludeMaskedShelfDuplicates,
  unpackVisitorLibraryBooks,
  type VisitorLibraryBooks,
} from './model/visitorLibraryBooks';
import { OfficialLibraryStickyCta } from './OfficialLibraryStickyCta';
import { PublicLibraryHeader, TasteControls } from './PublicLibraryHeader';
import { PublicLibraryLoadError } from './PublicLibraryLoadError';
import { PublicLibraryHeaderSkeleton } from './PublicLibrarySkeleton';
import { VisitorSignupBanner } from './VisitorCta';

import type { VisitorRecordStats } from './api/getLibraryRecordStats';
import type { LibraryTaste } from './model/libraryTaste';
import type { ReaderCard } from './model/readerCard';
import type { RecommendedEntry } from './model/recommendedShelf';
import type { Book } from '@/entities/book';
import type { OverallStats } from '@/entities/book';
import type { FollowSnapshot } from '@/entities/follow';
import type { Profile, ReadingGoal } from '@/entities/profile/types';
import type { SentenceMonthCounts } from '@/entities/quote';
import type { Badge, BadgeActivity } from '@/features/badge/model/badges';
import type { RoomSnapshotUrls } from '@/features/growing-library/model/roomSnapshot';
import type { RoomStyle } from '@/features/growing-library/model/roomStyle';
import type { ReadingMapLinks } from '@/widgets/library/readingMaps';
import type { ComponentProps, ReactNode } from 'react';

const RecommendedBooksShelf = dynamic(() =>
  import('./RecommendedBooksShelf').then((m) => m.RecommendedBooksShelf)
);

// 방문자가 받는 기본 서재에는 주인 전용 안내와 하단 배지 UI를 싣지 않는다.
const RatingNudgeCard = dynamic(() =>
  import('@/features/rating-nudge/ui/RatingNudgeCard').then(
    (m) => m.RatingNudgeCard
  )
);
const CoachTipHost = dynamic(() =>
  import('@/features/onboarding/ui/CoachTip').then((m) => m.CoachTipHost)
);
const JanuaryReadingGoalPrompt = dynamic(() =>
  import('@/features/profile/ui/JanuaryReadingGoalPrompt').then(
    (m) => m.JanuaryReadingGoalPrompt
  )
);
const BadgeSummary = dynamic(() =>
  import('@/features/badge/ui/BadgeSummary').then((m) => m.BadgeSummary)
);

const ReadingGoalDialog = dynamic(() =>
  import('@/features/profile/ui/ReadingGoalDialog').then(
    (module) => module.ReadingGoalDialog
  )
);

const LibraryBadges = ({
  activity,
  sealedBadges,
  firstTasteAnalysisAt,
  ...props
}: Omit<
  ComponentProps<typeof BadgeSummary>,
  'activity' | 'sealedBadges' | 'firstTasteAnalysisAt'
> & {
  activity: Promise<BadgeActivity | undefined>;
  sealedBadges?: Promise<Badge[]>;
  firstTasteAnalysisAt: Promise<string | null>;
}) => (
  <BadgeSummary
    {...props}
    activity={use(activity)}
    sealedBadges={sealedBadges && use(sealedBadges)}
    firstTasteAnalysisAt={use(firstTasteAnalysisAt)}
  />
);

type LibraryProfileDetails = {
  analyzableBookCount: number;
  newBooksSinceLastAnalysis: number | null;
  readerCard: ReaderCard;
  taste: LibraryTaste | null;
  showVisitorTasteTest: boolean;
  tasteAnalysisRemaining: number;
  followSnapshot: FollowSnapshot | null;
};

type LibraryRecommendations = {
  entries: Promise<RecommendedEntry[]>;
  revision?: number;
  count: number;
};

type PublicLibraryContentProps = {
  profile: Profile;
  username: string;
  recommendations?: Promise<LibraryRecommendations | null>;
  isOwnProfile: boolean;
  growingRoom: Promise<{
    style: RoomStyle;
    snapshot: RoomSnapshotUrls | null;
    emptyRoomPhoto?: boolean;
    started: boolean;
  } | null>;
  currentUserId?: string;
  bingoOwnerId?: string;
  canCheckLibrary?: boolean;
  books: Book[] | VisitorLibraryBooks;
  readingMaps?: Promise<{
    links: ReadingMapLinks;
    counts: Record<string, number>;
  }>;
  overallStats: OverallStats;
  visitorRecordStats?: VisitorRecordStats;
  currentYear: number;
  /** 한국 시간 기준 오늘 'YYYY-MM-DD' (서버에서 정한 값) */
  today: string;
  profileDetails: Promise<LibraryProfileDetails>;
  firstTasteAnalysisAt: Promise<string | null>;
  badgeActivity: Promise<BadgeActivity | undefined>;
  /** 비공개 책으로 받은 배지는 책 정보를 지워 방문자에게 전달한다. */
  sealedBadges?: Promise<Badge[]>;
  recapSlot?: ReactNode;
  sectionSlot?: { taste: ReactNode; notes: ReactNode } | null;
  tasteTestBadge?: ReactNode;
  sentenceData?: Promise<LibrarySentenceData>;
  calendarSummaryLinks?: ReactNode;
  sentenceMonthCounts?: Promise<SentenceMonthCounts>;
  readingGoals?: Promise<ReadingGoal[] | null>;
};

const recommendationPending = <p role='status'>추천 도서를 불러오는 중…</p>;
const recommendationError = (
  <PublicLibraryLoadError message='추천 목록을 불러오지 못했어요.' />
);

/**
 * 서재 컨텐츠 (Client Component)
 *
 * 예전엔 '공개 서재'와 '내 서재(DashboardContent)'가 따로였는데,
 * 이제 이 컴포넌트 하나가 isOwnProfile로 두 모드를 다 담당한다.
 * - 소유자: 목표 설정, 캘린더, 취향분석(PublicLibraryHeader가 담당)
 * - 방문자: 읽기 전용
 */
export const PublicLibraryContent = ({
  profile,
  username,
  recommendations,
  isOwnProfile,
  currentUserId,
  bingoOwnerId,
  canCheckLibrary,
  growingRoom,
  books: bookData,
  readingMaps,
  overallStats,
  visitorRecordStats,
  currentYear,
  today,
  profileDetails,
  firstTasteAnalysisAt,
  badgeActivity,
  sealedBadges,
  recapSlot,
  sectionSlot,
  tasteTestBadge,
  sentenceData,
  calendarSummaryLinks,
  sentenceMonthCounts,
  readingGoals,
}: PublicLibraryContentProps) => {
  const books = useMemo(
    () =>
      Array.isArray(bookData)
        ? bookData
        : unpackVisitorLibraryBooks(bookData, profile.id),
    [bookData, profile.id]
  );

  // 폰에서 등록하다 책등 확인을 놓친 책을 주인이 서재를 열 때 뒤에서 채운다
  useRepairMissingSpines(books, isOwnProfile);
  const router = useRouter();
  useEffect(() => {
    if (isOwnProfile) return watchLibraryChanges(books, () => router.refresh());
  }, [books, isOwnProfile, router]);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const section = resolveLibrarySection(
    searchParams.get('section'),
    isOwnProfile
  );
  const [goalDialog, setGoalDialog] = useState<'idle' | 'open' | 'closed'>(
    'idle'
  );
  const yearParam = searchParams.get('year');
  const isOfficialLibrary = isOfficialUsername(username);
  const { showWishlist, isWishlistView, isRecommendationsView } =
    resolveLibrarySpecialTabs({
      isOfficialLibrary,
      isOwnProfile,
      year: yearParam,
    });
  const parsedYear = yearParam ? Number(yearParam) : NaN;
  // 기본 보기 — 주인·방문자 모두 전체(HJ, 2026-12-01). 예전엔 주인만 올해로 열려
  // 같은 서재가 로그인 여부에 따라 다르게 열려 헷갈렸다. 서재는 "어떤 책을 읽어 온 사람인가"가 먼저다(HJ, 2026-11-24).
  // 매일 들르는 오늘의 문장 입구는 전체 보기에도 배너로 남긴다(LibraryView todayShortcut)
  const isAllView =
    yearParam === null ||
    yearParam === 'all' ||
    isWishlistView ||
    isRecommendationsView;
  const defaultYear = useMemo(
    () => resolveDefaultLibraryYear(books, currentYear),
    [books, currentYear]
  );
  const selectedYear =
    !isAllView && Number.isInteger(parsedYear) ? parsedYear : defaultYear;
  const selectedPeriod = isAllView ? null : selectedYear;

  const handleGoalOpen = () => setGoalDialog('open');
  const handleGoalClose = useCallback(() => setGoalDialog('closed'), []);
  const handleGoalSuccess = useCallback(() => router.refresh(), [router]);

  const availableYears = useMemo(
    () => getLibraryYears(books, currentYear),
    [books, currentYear]
  );

  const publicBooks = useMemo(
    () => books.filter((book) => book.is_public),
    [books]
  );

  // Keep all masked completions in the calendar. Shelf views count the public
  // copy once, in the same year or across all years depending on the view.
  const yearlyOverlap = visitorRecordStats?.shelfOverlap?.yearly;
  const allTimeOverlap = visitorRecordStats?.shelfOverlap?.all;
  const yearlyShelfBooks = useMemo(
    () => excludeMaskedShelfDuplicates(books, yearlyOverlap),
    [books, yearlyOverlap]
  );
  const allTimeShelfBooks = useMemo(
    () => excludeMaskedShelfDuplicates(books, allTimeOverlap),
    [books, allTimeOverlap]
  );
  const shelfSourceBooks = isAllView ? allTimeShelfBooks : yearlyShelfBooks;

  // 재독은 새 row 로 쌓이므로 그대로 그리면 같은 책이 회독 수만큼 책장에 선다
  const visibleBooks = useMemo(
    () =>
      dedupeReadings(
        filterBooksByLibraryYear(shelfSourceBooks, selectedPeriod, currentYear)
      ),
    [shelfSourceBooks, selectedPeriod, currentYear]
  );

  const compatibilityBookCount =
    currentUserId && !isOwnProfile
      ? countPublicCompatibilityBooks(publicBooks)
      : 0;

  // 개인 위시리스트 탭의 권수와 목록은 연도·공개 여부와 무관하게 같은 기준으로 센다.
  const wishlistBooks = useMemo(
    () =>
      showWishlist
        ? dedupeReadings(
            books.filter(
              (book) =>
                book.status === 'want_to_read' &&
                (isOwnProfile || (book.is_public && !book.is_masked))
            )
          )
        : [],
    [books, showWishlist, isOwnProfile]
  );

  const stats = useMemo(
    () => calculateBookStats(shelfSourceBooks, selectedPeriod, currentYear),
    [currentYear, shelfSourceBooks, selectedPeriod]
  );

  // 올해 통계 — 전체 보기의 목표 줄·캘린더·월별 완독용(전체 보기의 stats 는 전체 기간이다).
  // 올해 탭에서는 이미 계산한 통계를 재사용한다.
  const currentYearStats = useMemo(
    () =>
      selectedPeriod === currentYear
        ? stats
        : calculateBookStats(yearlyShelfBooks, currentYear, currentYear),
    [currentYear, yearlyShelfBooks, selectedPeriod, stats]
  );

  // 아무 해의 통계 — 전체 보기에서 연도별 추이 막대를 누르면 그 해 월별·평점을 그린다(HJ, 2026-12-05).
  // useCallback: LibraryView 의 useMemo 가 이 함수를 의존성으로 쓴다 → 렌더마다 새 함수면 매번 다시 센다
  const getYearStats = useCallback(
    (year: number) => calculateBookStats(yearlyShelfBooks, year, currentYear),
    [currentYear, yearlyShelfBooks]
  );

  // 가입 배너의 부채꼴 — 주인의 공개 완독 책 중 가장 최근 3권(표지가 있는 것)
  const recentCovers = useMemo(() => pickFanCovers(publicBooks), [publicBooks]);

  // 로그인하지 않은 방문자 — 가입 길(VisitorCta)을 보여 줄 대상
  const isVisitor = !currentUserId;
  const ownerName = profile.nickname || username;

  const readingGoal = profile.reading_goal;
  // 주인·방문자 모두 "그 해에 정한 목표"만 쓴다 — 없으면 0(목표 정하기)
  const goalTarget = resolveGoalTarget(readingGoal, selectedYear);
  // 전체 보기의 목표 줄은 늘 올해 목표 — selectedYear 는 올해 책이 없으면 작년을 가리킨다
  const currentGoalTarget = resolveGoalTarget(readingGoal, currentYear);

  // 주인에게만 — 별점만 남기면 취향 분석이 열리는 책이 있는지 (주인은 books 에 비공개 책까지 받는다)
  const unratedBooks = useMemo(
    () => (isOwnProfile ? pickUnratedCompleted(books) : []),
    [isOwnProfile, books]
  );
  const ratingNudgeFor = (analyzableCount: number) =>
    isOwnProfile
      ? toRatingNudge({
          analyzableCount,
          unratedCount: unratedBooks.length,
          minBooks: TASTE_ANALYSIS_MIN_BOOKS,
        })
      : null;

  const handleViewChange = (value: string) => {
    if (yearParam === value) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set('year', value);
    if (value !== 'wishlist') params.delete('shelf');

    // Next.js가 History API를 useSearchParams와 동기화하므로 서버 재요청 없이
    // URL·뒤로가기 기록은 유지하면서 화면만 즉시 바뀐다.
    window.history.pushState(null, '', `${pathname}?${params.toString()}`);
  };

  const isJanuary = isJanuaryReadingGoalVisit(today, currentYear);
  const ownerId = isOwnProfile ? currentUserId : undefined;
  const coachTip =
    ownerId && goalDialog !== 'open' ? (
      <DeferredLibrarySection data={profileDetails}>
        {({ analyzableBookCount, taste }) => (
          <CoachTipHost
            userId={ownerId}
            hideGoalTip={isJanuary}
            facts={{
              isOwner: true,
              bookCount: books.length,
              hasReadingGoal: readingGoal?.year === currentYear,
              analyzableBookCount,
              hasTasteAnalysis: Boolean(taste),
            }}
            actions={{
              'set-goal': { label: '목표 정하기', onClick: handleGoalOpen },
            }}
          />
        )}
      </DeferredLibrarySection>
    ) : null;

  return (
    <>
      {isOwnProfile && books.some((book) => book.is_public !== true) && (
        <PrivateBookRecordingGuard />
      )}
      <div className='mx-auto max-w-[1080px] md:mt-5'>
        <DeferredLibrarySection data={growingRoom}>
          {(room) =>
            room && (
              <RoomPreviewCard
                href={isOwnProfile ? MY_ROOM_PATH : publicRoomPath(username)}
                isOwner={isOwnProfile}
                ownerName={ownerName}
                bookCount={overallStats.journey.totalBooks}
                {...room}
                sharePath={isOwnProfile ? publicRoomPath(username) : undefined}
              />
            )
          }
        </DeferredLibrarySection>
        <DeferredLibrarySection
          data={profileDetails}
          pending={<PublicLibraryHeaderSkeleton />}
          failed={
            <PageContainer>
              <h1 className='py-8 text-xl font-bold'>{ownerName}님의 서재</h1>
            </PageContainer>
          }
        >
          {(details) => (
            <PublicLibraryHeader
              compatibilityBookCount={compatibilityBookCount}
              profile={profile}
              username={username}
              isOwnProfile={isOwnProfile}
              currentUserId={currentUserId}
              tasteTestBadge={tasteTestBadge}
              {...details}
              ratingNudge={ratingNudgeFor(details.analyzableBookCount)}
              goalSettings={
                isOwnProfile
                  ? {
                      currentYear,
                      currentGoal: readingGoal ?? null,
                      onSuccess: handleGoalSuccess,
                    }
                  : undefined
              }
            />
          )}
        </DeferredLibrarySection>
      </div>
      <div className='mx-auto max-w-[1080px] space-y-6 px-5 pb-12 md:px-7'>
        <LibraryView
          viewerId={currentUserId}
          sectionSlot={
            section === 'taste' && isOwnProfile ? (
              <div className='space-y-4'>
                {sectionSlot?.taste}
                <DeferredLibrarySection data={profileDetails}>
                  {(details) => {
                    const nudge = ratingNudgeFor(details.analyzableBookCount);
                    return (
                      <>
                        <TasteControls {...details} ratingNudge={nudge} />
                        {nudge && (
                          <RatingNudgeCard
                            nudge={nudge}
                            books={unratedBooks}
                            onSaved={() => router.refresh()}
                          />
                        )}
                      </>
                    );
                  }}
                </DeferredLibrarySection>
              </div>
            ) : (
              sectionSlot?.notes
            )
          }
          section={section}
          recapSlot={recapSlot}
          overallStats={overallStats}
          stats={stats}
          currentYearStats={currentYearStats}
          getYearStats={getYearStats}
          currentGoalTarget={currentGoalTarget}
          books={visibleBooks}
          readingMaps={readingMaps}
          availableYears={availableYears}
          selectedYear={selectedYear}
          isAllView={isAllView}
          currentYear={currentYear}
          today={today}
          goalTarget={goalTarget}
          onViewChange={handleViewChange}
          allShelfTitle={
            isOwnProfile
              ? '내 서재 전체'
              : `${profile.nickname || username}님의 서재 전체`
          }
          username={username}
          onSetGoal={isOwnProfile ? handleGoalOpen : undefined}
          calendarBooks={books}
          visitorRecordStats={visitorRecordStats}
          sentenceData={sentenceData}
          calendarSummaryLinks={calendarSummaryLinks}
          sentenceMonthCounts={sentenceMonthCounts}
          readingGoals={readingGoals}
          // 뱃지 — 주인은 비공개 책까지 센다. 방문자는 공개 책 + 책 정보를 지운 뱃지라 종류·단계가 같다. 전부는 상세 페이지에서.
          // 프로필 바로 아래에 있다가 '취향' 묶음 맨 아래로 내려갔다(HJ, 2026-11-11)
          badgeSlot={
            <ErrorBoundary fallback={null}>
              <Suspense fallback={null}>
                <LibraryBadges
                  activity={badgeActivity}
                  sealedBadges={sealedBadges}
                  username={username}
                  isOwner={isOwnProfile}
                  books={isOwnProfile ? books : publicBooks}
                  readingGoal={readingGoal ?? null}
                  firstTasteAnalysisAt={firstTasteAnalysisAt}
                />
              </Suspense>
            </ErrorBoundary>
          }
          additionalView={
            isOfficialLibrary
              ? {
                  label: RECOMMENDATIONS_TITLE,
                  countSlot: recommendations && (
                    <DeferredLibrarySection data={recommendations}>
                      {(result) =>
                        result && (
                          <span className='text-xs tabular-nums'>
                            {result.count.toLocaleString('ko-KR')}권
                          </span>
                        )
                      }
                    </DeferredLibrarySection>
                  ),
                  active: isRecommendationsView,
                  onSelect: () => handleViewChange(RECOMMENDATIONS_VIEW),
                  content:
                    isRecommendationsView && recommendations ? (
                      <DeferredLibrarySection
                        data={recommendations}
                        pending={recommendationPending}
                        failed={recommendationError}
                      >
                        {(result) =>
                          result ? (
                            <Suspense fallback={recommendationPending}>
                              <RecommendedBooksShelf
                                entries={result.entries}
                                editRevision={result.revision}
                                sharePath={RECOMMENDATIONS_PATH}
                              />
                            </Suspense>
                          ) : (
                            recommendationError
                          )
                        }
                      </DeferredLibrarySection>
                    ) : null,
                }
              : undefined
          }
          showWishlist={showWishlist}
          bingoOwnerId={bingoOwnerId}
          canCheckLibrary={canCheckLibrary}
          isOwner={isOwnProfile}
          isWishlistView={isWishlistView}
          wishlistBooks={wishlistBooks}
          allBooks={shelfSourceBooks}
          // books 는 주인이면 비공개·읽고 싶어요까지, 방문자면 공개분 + 가린 비공개 완독 책
          isLibraryEmpty={books.length === 0}
        />

        {isVisitor && (
          <VisitorSignupBanner name={ownerName} covers={recentCovers} />
        )}

        {/* 공식 서재만 — 비로그인 방문자에게 따라다니는 "나도 이런 서재 만들기"(HJ 12/5 A안) */}
        {isVisitor && isOfficialLibrary && <OfficialLibraryStickyCta />}

        {isOwnProfile && goalDialog !== 'idle' && (
          <ReadingGoalDialog
            isOpen={goalDialog === 'open'}
            onClose={handleGoalClose}
            currentYear={currentYear}
            currentGoal={readingGoal ?? null}
            onSuccess={handleGoalSuccess}
          />
        )}

        {isJanuary &&
        ownerId &&
        goalDialog === 'idle' &&
        readingGoal?.year !== currentYear &&
        readingGoals ? (
          <DeferredLibrarySection data={readingGoals} failed={coachTip}>
            {(history) =>
              needsJanuaryReadingGoal(currentYear, readingGoal, history) ? (
                <JanuaryReadingGoalPrompt
                  key={ownerId + ':' + currentYear}
                  userId={ownerId}
                  year={currentYear}
                  fallback={coachTip}
                  onSetGoal={handleGoalOpen}
                />
              ) : (
                coachTip
              )
            }
          </DeferredLibrarySection>
        ) : (
          coachTip
        )}
      </div>
    </>
  );
};
