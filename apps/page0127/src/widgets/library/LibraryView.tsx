'use client';

import { type ComponentProps, type ReactNode, useState } from 'react';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { dedupeReadings } from '@/entities/book';

import { AnnualRecord, YearAction } from './AnnualRecord';
import { DeferredLibrarySection } from './DeferredLibrarySection';
import { openLibraryTab, selectLibraryTab } from './libraryNavigation';
import { Picker, Rows, type Shelf, ShelfBrowser } from './ShelfBrowser';
import { YearGoalStrip } from './YearGoalStrip';

import type { Book } from '@/entities/book';
import type { BookStats, OverallStats } from '@/entities/book';
import type { DailySentence } from '@/entities/daily-sentence';
import type { ReadingGoal } from '@/entities/profile/types';
import type { SentenceMonthCounts } from '@/entities/quote';
import type { ViewTabs } from '@/widgets/dashboard/ViewTabs';
import type { ReadingMapLinks } from '@/widgets/library/readingMaps';
import type { VisitorRecordStats } from '@/widgets/public-library/api/getLibraryRecordStats';

const ReadingBingo = dynamic(() =>
  import('./bingo/ReadingBingo').then((m) => m.ReadingBingo)
);
const LibraryLoanCheck = dynamic(() =>
  import('@/features/library-loan/ui/LibraryLoanCheck').then(
    (m) => m.LibraryLoanCheck
  )
);
const ReadingRecord = dynamic(() =>
  import('./ReadingRecord').then((m) => m.ReadingRecord)
);
const LibraryBalance = dynamic(() =>
  import('./LibraryBalance').then((m) => m.LibraryBalance)
);
const YearlyTrendChart = dynamic(
  () =>
    import('@/features/stats/ui/YearlyTrendChart').then(
      (m) => m.YearlyTrendChart
    ),
  { ssr: false }
);
const RatingSummaryCard = dynamic(() =>
  import('@/features/stats/ui/RatingSummaryCard').then(
    (m) => m.RatingSummaryCard
  )
);
const RecordPlaceholder = () => (
  <div
    role='status'
    className='min-h-60 py-8 text-center text-sm text-text-body'
  >
    독서 기록을 불러오고 있어요.
  </div>
);
export type LibrarySentenceData = {
  draws: DailySentence[];
  counts?: Record<string, number>;
  todaySlot: ReactNode;
};

const LibraryReadingRecord = ({
  sentences,
  calendar,
  ...props
}: ComponentProps<typeof ReadingRecord> & {
  sentences?: Promise<LibrarySentenceData>;
}) => {
  const record = <ReadingRecord {...props} calendar={calendar} />;
  if (!sentences) return record;
  return (
    <DeferredLibrarySection
      data={sentences}
      pending={<RecordPlaceholder />}
      failed={record}
    >
      {({ draws, todaySlot, counts }) => (
        <ReadingRecord
          {...props}
          calendar={{
            ...calendar,
            savedCounts: counts,
            sentenceDraws: draws,
            todaySlot,
          }}
        />
      )}
    </DeferredLibrarySection>
  );
};

type LibraryViewProps = {
  viewerId?: string;
  section?: string;
  sectionSlot?: ReactNode;
  recapSlot?: ReactNode;
  /** 전체 독서 통계 (연도 무관) */
  overallStats: OverallStats;
  visitorRecordStats?: VisitorRecordStats;

  /** 선택 연도 기준 통계 */
  stats: BookStats;

  /**
   * 올해 통계 — 전체 보기의 목표 줄·캘린더·월별 완독용.
   * 전체 보기의 stats 는 전체 기간이라(monthlyReading 이 모든 해의 같은 달을 더한다) 올해 숫자를 따로 받는다
   */
  currentYearStats: BookStats;

  /**
   * 아무 해의 통계 — 전체 보기에서 연도별 추이 막대를 누르면 그 해 월별·평점을 그린다.
   * books 는 이미 회독을 합친 목록이라 여기서 다시 세면 그 해 회독이 빠진다 → 원본을 가진 부모가 센다
   */
  getYearStats: (year: number) => BookStats;

  /** 올해 목표 권수 — goalTarget 은 selectedYear(올해 책이 없으면 작년) 기준이라 따로 받는다 */
  currentGoalTarget: number;

  /** 책 목록 (전체 뷰=전부, 연도 뷰=그 해) */
  books: Book[];
  readingMaps?: Promise<{
    links: ReadingMapLinks;
    counts: Record<string, number>;
  }>;

  /** 사용 가능한 연도 목록 */
  availableYears: number[];

  /** 현재 선택된 연도 */
  selectedYear: number;

  /** 전체(누적) 뷰인지 — false면 연도 뷰 */
  isAllView: boolean;

  /** 현재 연도 */
  currentYear: number;

  /** 한국 시간 기준 오늘 'YYYY-MM-DD' — 속도 계산·달력의 기준 */
  today: string;

  /** 해당 연도의 독서 목표 권수 (0이면 목표 없음) */
  goalTarget: number;

  /** 탭 전환 — 라우팅 경로가 화면마다 달라 콜백으로 받는다 */
  onViewChange: (value: string) => void;

  /** 전체 뷰의 책장 제목 (서재 성격에 따라 다르게) */
  allShelfTitle?: string;

  /** 공개 서재에서 책 링크에 쓸 username (내 서재는 생략) */
  username?: string;

  /**
   * 지금 이 서재의 주인이 보고 있는지.
   *
   * ⚠️ `username` 유무로는 판별할 수 없다 — 내 서재로 들어가도 `/[username]` 으로
   * 넘어오기 때문에 주인도 방문자도 같은 라우트를 본다. 빈 서재 안내 문구가
   * "첫 책을 기록해 보세요"(주인) / "아직 공개된 기록이 없어요"(방문자)로 갈린다.
   */
  isOwner?: boolean;

  /** 목표 설정 — 소유자에게만 전달 (없으면 버튼 자체가 안 보인다) */
  onSetGoal?: () => void;

  /** 달력에 그릴 책 — 방문자는 공개만, 주인은 비공개 포함(반투명) */
  calendarBooks?: Book[];
  /** 주인에게만 — 캘린더 책갈피와 오늘의 문장 입구. */
  sentenceData?: Promise<LibrarySentenceData>;
  /** 달력 아래 완독 줄 오른쪽(주인: 문장 서랍·주간 회상 바로가기) */
  calendarSummaryLinks?: ReactNode;
  /** 방문자 캘린더의 "N월에 모은 문장 N개" — 개수만 */
  sentenceMonthCounts?: Promise<SentenceMonthCounts>;
  /** 해마다 정한 목표 — 연도별 완독 추이에 겹쳐 그린다 */
  readingGoals?: Promise<ReadingGoal[] | null>;
  /** 배지 줄 — 취향 묶음 맨 아래에 둔다(HJ, 2026-11-11). 예전엔 프로필 바로 아래였다 */
  badgeSlot?: ReactNode;

  /** '읽고 싶어요' 탭 노출 여부 (내 서재에서만 true) */
  showWishlist?: boolean;
  bingoOwnerId?: string;
  canCheckLibrary?: boolean;

  /** 지금 위시리스트 뷰를 보고 있는지 (탭 상태는 상위가 URL로 소유) */
  isWishlistView?: boolean;

  /** 위시리스트 책 목록 — 연도와 무관한 전체 want_to_read (내 서재만 주입) */
  wishlistBooks?: Book[];

  additionalView?: NonNullable<
    ComponentProps<typeof ViewTabs>['additionalView']
  > & {
    content: ReactNode;
  };

  /** 연도별 균형 비교를 위한 재독 병합 전 전체 책 */
  allBooks: Book[];

  /**
   * 이 서재에 기록이 하나도 없는지 (주인=비공개·읽고 싶어요 포함 전체, 방문자=공개분).
   *
   * `books` 는 지금 탭(연도)의 책뿐이라 "그 해만 비었다"와 "처음 왔다"를 가리지 못한다.
   * 비공개 책만 있는 주인에게 "첫 책을 기록해 보세요"를 보이면 사실과 다르다.
   */
  isLibraryEmpty?: boolean;
};

export const LibraryView = ({
  viewerId,
  overallStats,
  visitorRecordStats,
  stats,
  currentYearStats,
  getYearStats,
  currentGoalTarget,
  books,
  readingMaps,
  availableYears,
  selectedYear,
  isAllView,
  currentYear,
  today,
  section = 'shelf',
  sectionSlot,
  recapSlot,
  onViewChange,

  username,
  isOwner = false,
  onSetGoal,
  calendarBooks = [],
  sentenceData,
  calendarSummaryLinks,
  sentenceMonthCounts,
  readingGoals,
  badgeSlot,
  showWishlist = false,
  bingoOwnerId,
  canCheckLibrary,
  isWishlistView = false,
  wishlistBooks = [],
  additionalView,
  allBooks,
  isLibraryEmpty = false,
}: LibraryViewProps) => {
  // 링크 계산은 세 곳(읽는 중 스트립·완독 shelf·위시리스트)이 같은 규칙을 써야 한다
  // 방문자는 책 정보 페이지로 간다(2026-12-09 HJ D안) — /info 가 ISBN 으로 책 정보를 찾아 보내고,
  // 맨 위에 이 서재 주인의 기록 카드를 붙인다. 직접 등록 책은 책 정보 페이지가 없어 기록 페이지 그대로.
  // 주인은 수정·메모·문장이 있는 기록 페이지로 간다.
  const bookHref = (book: Book) => {
    if (!username) return `/books/${book.id}`;
    if (isOwner || book.source === 'manual') return `/${username}/${book.id}`;
    return `/${username}/${book.id}/info`;
  };

  const query = useSearchParams();
  const shelf: Shelf = isWishlistView
    ? 'want_to_read'
    : query.get('shelf') === 'reading'
      ? 'reading'
      : 'completed';
  const root = '/' + username;
  const period = (
    <Picker
      name='기간 선택'
      value={isAllView ? 'all' : String(selectedYear)}
      change={(v) => {
        setCrossing(null);
        onViewChange(v);
      }}
      options={Object.fromEntries([
        ['all', '전체 기간'],
        ...Array.from(new Set([...availableYears, selectedYear])).map((y) => [
          String(y),
          y + '년',
        ]),
      ])}
    />
  );
  const completed = books.filter((b) => b.status === 'completed');
  const reading = dedupeReadings(
    calendarBooks.filter(
      (b) =>
        b.status === 'reading' && (isOwner || (b.is_public && !b.is_masked))
    )
  );
  const selectShelf = (s: Shelf) => {
    const params = new URLSearchParams(query.toString());
    params.delete('collection');
    if (s === 'reading') params.set('shelf', 'reading');
    else params.delete('shelf');
    if (s === 'want_to_read') params.set('year', 'wishlist');
    else if (isWishlistView || additionalView?.active) params.delete('year');
    window.history.pushState(null, '', root + '?' + params);
  };
  const tabs = [
    ['shelf', '책장'],
    ['stats', '독서 통계'],
    ...(isOwner
      ? [
          ['taste', '취향 분석'],
          ['notes', '문장 노트'],
        ]
      : []),
  ];
  const [rating, setRating] = useState<number | 'life' | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [crossing, setCrossing] = useState<{
    year: number;
    month: number;
  } | null>(null);
  const barYear = isAllView ? (year ?? currentYear) : selectedYear;
  const monthly =
    barYear === currentYear ? currentYearStats : getYearStats(barYear);
  const visitorYear = visitorRecordStats?.years[selectedYear];
  const ratings = isAllView
    ? overallStats.ratingDistribution
    : (visitorYear?.ratingReading ?? stats.ratingReading);
  const rated = ratings.filter((r) => r.rating > 0);
  const average =
    rated.reduce((n, r) => n + r.count * r.rating, 0) /
    Math.max(
      1,
      rated.reduce((n, r) => n + r.count, 0)
    );
  const content = (maps?: {
    links: ReadingMapLinks;
    counts: Record<string, number>;
  }) => (
    <ShelfBrowser
      viewerId={viewerId}
      collection={shelf === 'completed' ? query.get('collection') : null}
      clearCollection={() => selectShelf('completed')}
      collections={{ completed, reading, want_to_read: wishlistBooks }}
      shelf={shelf}
      onShelf={selectShelf}
      period={period}
      showWishlist={showWishlist}
      isOwner={isOwner}
      username={username}
      bookHref={bookHref}
      today={today}
      maps={maps?.links}
      counts={maps?.counts}
      extra={
        canCheckLibrary &&
        shelf === 'want_to_read' && (
          <LibraryLoanCheck books={wishlistBooks} bookHref={bookHref} />
        )
      }
      empty={
        isLibraryEmpty && (
          <div className='py-12 text-center text-sm text-text-body'>
            {isOwner ? (
              <Link
                href='/books/add'
                className='rounded-xl bg-accent px-5 py-3 font-semibold text-primary'
              >
                첫 책을 기록해 보세요
              </Link>
            ) : (
              '아직 공개된 책이 없어요.'
            )}
          </div>
        )
      }
    />
  );
  const trend = (goals?: ReadingGoal[] | null) => (
    <YearlyTrendChart
      data={overallStats.yearlyTrend}
      goals={goals ?? undefined}
      year={barYear}
      onYearClick={(y) => {
        setCrossing(null);
        setYear(y);
      }}
    />
  );
  return (
    <>
      {isOwner && (
        <YearGoalStrip
          completed={currentYearStats.totalCompletedBooks}
          target={currentGoalTarget}
          onSetGoal={onSetGoal}
          onOpenYear={() =>
            openLibraryTab(
              root + '?section=stats&year=' + currentYear + '#library-tabs'
            )
          }
        >
          {bingoOwnerId && (
            <ReadingBingo
              key={bingoOwnerId}
              summary
              owner={bingoOwnerId}
              books={wishlistBooks}
              library={calendarBooks}
            />
          )}
        </YearGoalStrip>
      )}
      <nav
        aria-label='서재 메뉴'
        id='library-tabs'
        className='flex scroll-mt-20 border-b border-line-soft text-sm font-semibold text-text-subtle md:text-base'
      >
        {tabs.map(([k, label]) => (
          <a
            onClick={(event) => {
              selectLibraryTab(event);
              if (
                event.defaultPrevented &&
                (k !== section || additionalView?.active)
              ) {
                if (k === 'shelf' || k === 'stats')
                  trackEvent('cta_click', {
                    location: `${isOwner ? 'own' : 'public'}_${k}`,
                  });
                else if (isOwner && (k === 'notes' || k === 'taste'))
                  trackEvent('cta_click', { location: `own_${k}` });
              }
            }}
            key={k}
            href={root + '?section=' + k + '#library-tabs'}
            aria-current={
              k === section && !additionalView?.active ? 'page' : undefined
            }
            className='relative flex-1 border-b-[3px] border-transparent py-3 text-center hover:text-primary aria-[current=page]:border-primary aria-[current=page]:text-primary'
          >
            {label}
          </a>
        ))}
        {additionalView && (
          <a
            onClick={(event) => {
              selectLibraryTab(event);
              if (event.defaultPrevented && !additionalView.active)
                trackEvent('cta_click', {
                  location: isOwner
                    ? 'own_recommendations'
                    : 'public_recommendations',
                });
            }}
            href={root + '?year=recommendations#library-tabs'}
            className='relative flex-1 border-b-[3px] border-transparent py-3 text-center hover:text-primary aria-[current=page]:border-primary aria-[current=page]:text-primary'
            aria-current={additionalView.active ? 'page' : undefined}
          >
            {additionalView.label} {additionalView.countSlot}
          </a>
        )}
      </nav>
      {additionalView?.active ? (
        additionalView.content
      ) : section === 'notes' || section === 'taste' ? (
        sectionSlot
      ) : section === 'stats' ? (
        <div className='space-y-5' id='library-record'>
          <div className='flex flex-wrap items-center justify-between gap-x-3'>
            <h2 className='sr-only'>독서 통계</h2>
            {period}
            {isOwner &&
              !isAllView &&
              selectedYear === currentYear &&
              currentGoalTarget > 0 && (
                <YearAction
                  completed={completed}
                  reading={reading}
                  target={currentGoalTarget}
                  year={currentYear}
                  bookHref={bookHref}
                />
              )}
          </div>
          <section className='space-y-5 rounded-2xl border border-line-soft bg-card p-5'>
            <h3 className='font-bold'>
              {isAllView ? '지금까지의 기록' : selectedYear + '년 독서 기록'}
            </h3>
            <AnnualRecord
              key={isAllView ? 'all' : selectedYear}
              root={root}
              year={selectedYear}
              completed={completed}
              total={stats.totalCompletedBooks}
              pages={
                isAllView
                  ? overallStats.journey.totalPages
                  : (visitorYear?.totalPages ?? stats.totalPages)
              }
              journey={isAllView ? overallStats.journey : undefined}
            />
            {visitorRecordStats && (
              <p className='text-xs text-text-subtle'>
                비공개 완독도 포함해요. 인생책은 공개한 책만 보여요.
              </p>
            )}
          </section>
          <LibraryReadingRecord
            key={barYear}
            onYearChange={(next) => {
              setCrossing(next);
              if (isAllView) setYear(next.year);
              else onViewChange(String(next.year));
            }}
            sentences={sentenceData}
            calendar={{
              year: barYear,
              initialMonth:
                crossing?.year === barYear ? crossing.month : undefined,
              books: calendarBooks,
              today,
              isOwner,
              bookHref,
              annualBookCount: monthly.totalCompletedBooks,
              pagesByMonth: visitorRecordStats?.calendarPagesByMonth,
              summaryLinks: calendarSummaryLinks,
              notesPath: isOwner ? root + '?section=notes' : undefined,
              sentenceMonthCounts,
              sentenceDraws: [],
            }}
            monthlyCounts={Array.from(
              { length: 12 },
              (_, i) =>
                monthly.monthlyReading.find((m) => m.month === i + 1)?.count ??
                0
            )}
            leftCard={
              isAllView && (
                <section className='min-w-0 rounded-2xl border border-line-soft bg-card p-5'>
                  <h3 className='mb-4 font-bold'>연도별 완독 추이</h3>
                  {readingGoals ? (
                    <DeferredLibrarySection
                      data={readingGoals}
                      failed={trend()}
                    >
                      {trend}
                    </DeferredLibrarySection>
                  ) : (
                    trend()
                  )}
                </section>
              )
            }
            ratingCard={
              <div className='grid grid-cols-1 items-start gap-5 lg:grid-cols-2'>
                <div className='min-w-0 rounded-2xl border border-line-soft bg-card p-5'>
                  {isAllView ? (
                    <LibraryBalance
                      books={books}
                      aggregate={visitorRecordStats?.balance}
                    />
                  ) : (
                    <LibraryBalance
                      books={allBooks}
                      aggregate={visitorYear?.balance}
                      year={selectedYear}
                      currentYear={currentYear}
                    />
                  )}
                </div>
                <div className='space-y-4'>
                  <RatingSummaryCard
                    key={isAllView ? 'all' : selectedYear}
                    year={isAllView ? undefined : selectedYear}
                    ratings={ratings}
                    averageRating={average}
                    total={stats.totalCompletedBooks}
                    lifeBooks={completed.filter(
                      (b) => b.is_life_book && !b.is_masked
                    )}
                    bookHref={bookHref}
                    onRatingClick={
                      visitorRecordStats
                        ? undefined
                        : (r) => setRating(rating === r ? null : r)
                    }
                  />
                  {rating !== null && !visitorRecordStats && (
                    <Rows
                      key={rating}
                      books={completed.filter((b) =>
                        rating === 'life'
                          ? b.is_life_book
                          : !b.is_life_book && (b.rating ?? 0) === rating
                      )}
                      bookHref={bookHref}
                      today={today}
                      isOwner={isOwner}
                    />
                  )}
                </div>
              </div>
            }
          />
          {badgeSlot}
          {recapSlot}
        </div>
      ) : (
        <div id='library-shelf'>
          {readingMaps && shelf === 'reading' ? (
            <DeferredLibrarySection
              data={readingMaps}
              pending={content()}
              failed={content()}
            >
              {content}
            </DeferredLibrarySection>
          ) : (
            content()
          )}
        </div>
      )}
    </>
  );
};
