'use client';

import {
  type ComponentProps,
  lazy,
  type ReactNode,
  Suspense,
  useMemo,
  useState,
  useTransition,
} from 'react';

import dynamic from 'next/dynamic';
import Link from 'next/link';

import { Button, Card, CardContent, CardHeader, CardTitle } from '@repo/ui';
import { ChevronDown, ChevronLeft, Plus } from 'lucide-react';

import { RenderWhenNear } from '@/shared/ui/RenderWhenNear';

import { ShareSheetButton } from '@/features/share';
import { useLibraryFilters } from '@/features/stats/model/useLibraryFilters';

import { ReadingJourneyCard } from '@/widgets/dashboard/ReadingJourneyCard';
import { ViewTabs } from '@/widgets/dashboard/ViewTabs';
import { MissingSpineArt } from '@/widgets/not-found';

import { DeferredLibrarySection } from './DeferredLibrarySection';
import { EmptyShelfNote } from './EmptyShelfNote';
import { LibrarySectionNav } from './LibrarySectionNav';
import { ReadingNowStrip } from './ReadingNowStrip';
import { ShelfListPreview } from './ShelfListPreview';
import { TodaySentenceBanner } from './TodaySentenceBanner';
import { YearGoalStrip } from './YearGoalStrip';

import type { Book } from '@/entities/book';
import type { BookStats, OverallStats } from '@/entities/book';
import type { DailySentence } from '@/entities/daily-sentence';
import type { ReadingGoal } from '@/entities/profile/types';
import type { SentenceMonthCounts } from '@/entities/quote';
import type { RatingFilter } from '@/features/stats/model/useLibraryFilters';
import type { ReadingMapLinks } from '@/widgets/library/readingMaps';
import type { VisitorRecordStats } from '@/widgets/public-library/api/getLibraryRecordStats';

// 검색·정렬·책장 표시는 같은 청크에서 시작해 순차 요청을 피한다.
const ShelfList = lazy(() =>
  import('./ShelfList').then(({ ShelfList }) => ({ default: ShelfList }))
);

// 기본 책장에는 필요 없는 탭과 하단 통계는 실제로 그릴 때 불러온다.
const OverallDistribution = dynamic(() =>
  import('@/features/stats/ui/OverallDistribution').then(
    (m) => m.OverallDistribution
  )
);
const RatingSummaryCard = dynamic(() =>
  import('@/features/stats/ui/RatingSummaryCard').then(
    (m) => m.RatingSummaryCard
  )
);
const YearSummary = dynamic(() =>
  import('@/features/stats/ui/YearSummary').then((m) => m.YearSummary)
);
const WishlistShelf = dynamic(() =>
  import('./WishlistShelf').then((m) => m.WishlistShelf)
);

// 전체 탭의 기록·취향은 책장 아래에 있다. 바로가기 대상인 제목은 먼저 그리고,
// 본문은 스크롤이 가까워질 때 불러온다. 로딩 중에도 달력과 차트 자리를 유지한다.
const RecordPlaceholder = () => (
  <div aria-hidden className='h-[1800px] rounded-2xl bg-muted lg:h-[1320px]' />
);
const BalancePlaceholder = () => (
  <div aria-hidden className='h-[720px] rounded-2xl bg-muted md:h-[440px]' />
);
const ReadingRecord = dynamic(
  () => import('./ReadingRecord').then((m) => m.ReadingRecord),
  { loading: RecordPlaceholder }
);
// 빈 서재에서는 캘린더만 따로 노출한다. 정적 import로 기록 코드가 다시 묶이지 않게 한다.
const ReadingCalendar = dynamic(() =>
  import('./ReadingCalendar').then((m) => m.ReadingCalendar)
);
const LibraryBalance = dynamic(
  () => import('./LibraryBalance').then((m) => m.LibraryBalance),
  { loading: BalancePlaceholder }
);

// 연도별 추이는 recharts(압축 약 90KB) — 프로필 첫 화면 JS 에 실리지 않게 나중에 불러온다.
// 브라우저 측정(ResponsiveContainer)이 필요해 SSR 에서도 뺀다. 자리는 차트 높이(300px)만큼 잡아 둔다(CLS)
// dynamic 만으로는 hydration 직후 바로 받으므로, RenderWhenNear 로 화면 가까이서 그린다(2026-11-23)
const TrendChartSkeleton = () => (
  <div className='h-[300px] animate-pulse rounded-lg bg-muted' />
);
const YearlyTrendChart = dynamic(
  () =>
    import('@/features/stats/ui/YearlyTrendChart').then(
      (m) => m.YearlyTrendChart
    ),
  {
    ssr: false,
    loading: TrendChartSkeleton,
  }
);

/** 목표 달성 이미지를 그리는 동안의 문구 — 서재 스토리와 같은 책장을 세운다 */
const GOAL_STORY_LOADING = {
  title: '달성 이미지를 그리고 있어요',
  wait: '올해 책장을 펼치는 중…',
  slow: '올해 읽은 책을 한 권씩 꽂는 중이에요. 조금만 기다려 주세요.',
};

export type LibrarySentenceData = {
  draws: DailySentence[];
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
      {({ draws, todaySlot }) => (
        <ReadingRecord
          {...props}
          calendar={{ ...calendar, sentenceDraws: draws, todaySlot }}
        />
      )}
    </DeferredLibrarySection>
  );
};

type LibraryViewProps = {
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
  readingMaps?: Promise<ReadingMapLinks>;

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
  /** 캘린더 패널 맨 아래(주인: 내가 모은 문장 한 줄) */
  calendarFooterSlot?: ReactNode;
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

/**
 * 서재 본문 (내 서재 · 공개 서재 공용)
 *
 * 왜 공유하는가:
 * - 두 화면의 '통계 본문'은 원래 같은 것이었는데 위젯이 갈라져 있어
 *   한 번 고칠 때마다 양쪽을 똑같이 수정해야 했다.
 * - 헤더·액션·다이얼로그처럼 화면마다 다른 부분은 각 위젯에 남기고,
 *   여기서는 '탭 + 통계 + 책장'만 담당한다.
 *
 * 필터 상태를 이 컴포넌트가 소유한다 — 차트 클릭과 책장 필터가
 * 같은 상태를 공유해야 하므로, 둘을 함께 가진 여기가 맞는 위치다.
 */
export const LibraryView = ({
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
  goalTarget,
  onViewChange,
  allShelfTitle = '서재 전체',
  username,
  isOwner = false,
  onSetGoal,
  calendarBooks = [],
  sentenceData,
  calendarFooterSlot,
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
  const filters = useLibraryFilters();

  // 링크 계산은 세 곳(읽는 중 스트립·완독 shelf·위시리스트)이 같은 규칙을 써야 한다
  // 방문자는 책 정보 페이지로 간다(2026-12-09 HJ D안) — /info 가 ISBN 으로 책 정보를 찾아 보내고,
  // 맨 위에 이 서재 주인의 기록 카드를 붙인다. 직접 등록 책은 책 정보 페이지가 없어 기록 페이지 그대로.
  // 주인은 수정·메모·문장이 있는 기록 페이지로 간다.
  const bookHref = (book: Book) => {
    if (!username) return `/books/${book.id}`;
    if (isOwner || book.source === 'manual') return `/${username}/${book.id}`;
    return `/${username}/${book.id}/info`;
  };

  // status로 3분할 — 서재 본문은 완독만, 읽는 중은 상단 스트립, 읽고 싶은은 별도 탭
  const readingBooks = books.filter((book) => book.status === 'reading');
  const completedBooks = books.filter((book) => book.status === 'completed');

  // 차트 클릭 → 목록 필터링은 급하지 않음 → 우선순위를 낮춰 입력 응답성을 지킨다
  const [isFilterPending, startFilterTransition] = useTransition();

  const handleRatingClick = (rating: RatingFilter) =>
    startFilterTransition(() => filters.toggleRating(rating));

  /*
    전체 보기 '기록' — 평소엔 [연도별 완독 추이 | 전체 평점 분포],
    추이 막대를 누르면 그 자리에서 [그 해 월별 완독 | 그 해 평점 분포]로 바뀐다(HJ, 2026-12-05 A안).
    탭 이동(URL)이 아니라 화면 상태(useState)인 이유: 페이지를 옮기는 게 아니라 카드 안에서 보기만 바꾸는 것이라
    누를 때마다 방문 기록이 쌓이면 브라우저 뒤로가기가 오히려 헷갈린다. 되돌아가기는 카드 위 '← 연도별' 버튼.
  */
  const [recordYear, setRecordYear] = useState<number | null>(null);
  const recordYearStats = useMemo(
    () => (recordYear === null ? null : getYearStats(recordYear)),
    [recordYear, getYearStats]
  );

  const visitorYearStats = visitorRecordStats?.years[selectedYear];
  const visitorRecordYearStats =
    recordYear === null ? undefined : visitorRecordStats?.years[recordYear];

  /*
    기록이 하나도 없을 때는 안내를 **통계보다 먼저** 보여준다 — 연도 뷰·전체 뷰 둘 다.

    처음 가입한 사람이 가장 먼저 보는 건 연도 뷰(올해)다. 예전엔 이 안내가 전체 뷰에만
    있어서, 첫 화면은 "0권" 큰 숫자와 "조건에 맞는 책이 없어요"로 시작했다.
    숫자만 놓으면 초대가 아니라 **빈 성적표**로 읽힌다. 같은 이유로 공유
    카드에서도 0권일 때는 숫자를 세지 않기로 했다
    (app/(public)/[username]/opengraph-image.tsx).

    통계 카드를 지우지는 않지만 **접어 둔다**. 다 펼쳐 두면 "올해 첫 완독", "꽂힌 책 없음",
    "분야가 채워져요", 0 으로 찬 달력·평점까지 빈 안내가 줄줄이 반복돼 지쳐 보인다.
    안내는 맨 위 하나로 충분하고, 어디가 채워지는지는 궁금한 사람만 펼쳐 본다.

    모바일 GNB 의 "도서 추가"는 + 아이콘뿐이라 "상단 도서 추가"라는 말만으로는
    찾기 어렵다 → 주인에게는 여기서 바로 가는 버튼을 준다.
  */
  const isGoalPinned = isLibraryEmpty && goalTarget > 0;

  const emptyNotice = isLibraryEmpty && (
    <Card className='rounded-2xl border-dashed bg-card py-6 shadow-none'>
      <CardHeader>
        {/* 방문자에게는 빈 선반 그림부터 — 주인 화면은 첫 책 이탈 작업과 함께 본다 */}
        {!isOwner && <MissingSpineArt className='mx-auto mb-2 h-20 w-32' />}
        <CardTitle>
          {isOwner ? '첫 책을 기록해 보세요' : '아직 꽂힌 책이 없어요'}
        </CardTitle>
        <p className='text-sm text-muted-foreground'>
          {isOwner
            ? '한 권을 넣으면 아래 통계가 채워지기 시작해요. 한 권이면 충분해요.'
            : '이 서재의 주인이 책을 공개하면 여기에 쌓여요.'}
        </p>
      </CardHeader>
      {isOwner && (
        <CardContent className='flex flex-wrap gap-2'>
          <Button asChild size='sm'>
            <Link href='/books/add'>
              <Plus aria-hidden='true' />책 추가
            </Link>
          </Button>
          {/* 목표 버튼은 아래 접힌 올해 요약 안에도 있지만, 접혀 있으면 못 찾는다.
            목표를 정해 요약이 밖으로 나와 있으면(연도 뷰) 거기 '목표 수정'이 있으니 겹치지 않게 뺀다 */}
          {onSetGoal && !(isGoalPinned && !isAllView) && (
            <Button variant='outline' size='sm' onClick={onSetGoal}>
              올해 목표 정하기
            </Button>
          )}
        </CardContent>
      )}
    </Card>
  );

  // 기록이 없을 때 통계·책장을 접어 두는 틀 — 기록이 있으면 그대로 펼쳐 둔다
  const collapseWhenEmpty = (content: ReactNode) =>
    // 미리 보기는 주인을 위한 것 — 방문자에게 0 으로 찬 통계는 빈 성적표라 접힌 상자째 뺀다
    isLibraryEmpty && !isOwner ? null : isLibraryEmpty ? (
      <details className='group rounded-2xl border border-line-soft bg-card'>
        <summary className='flex cursor-pointer list-none items-center gap-1.5 px-5 py-4 text-sm text-text-body hover:text-text-strong [&::-webkit-details-marker]:hidden'>
          <ChevronDown
            aria-hidden='true'
            className='size-4 transition-transform group-open:rotate-180'
          />
          책을 기록하면 채워질 통계 미리 보기
        </summary>
        <div className='space-y-6 border-t border-line-soft p-5'>{content}</div>
      </details>
    ) : (
      content
    );

  /*
    올해 요약 카드. 기록이 없으면 통계와 함께 접어 두지만, **그 해 목표를 정해 뒀으면 꺼내 둔다.**
    목표를 정한 직후 서재가 비어 있다는 이유로 목표가 접힌 상자 속에 숨으면
    "저장이 안 됐나?"로 읽힌다. 0권 카드는 한 줄로 낮게 접히고(data-compact)
    "올해 목표 N권, 첫 책부터 시작해요"라고 말하므로 빈 성적표가 되지 않는다.
  */
  const yearSummary = (
    <YearSummary
      year={selectedYear}
      today={today}
      completed={stats.totalCompletedBooks}
      target={goalTarget}
      totalPages={stats.totalPages}
      averageRating={visitorYearStats?.averageRating ?? stats.averageRating}
      lifeBookCount={stats.lifeBookCount}
      monthlyReading={stats.monthlyReading}
      isOwner={isOwner}
      onSetGoal={
        onSetGoal && selectedYear === currentYear ? onSetGoal : undefined
      }
      goalShare={
        // 자랑은 주인이 한다. 이미지는 올해 목표만 그린다(goal-story 라우트)
        isOwner && username && selectedYear === currentYear ? (
          <ShareSheetButton
            location='goal'
            path={`/${username}`}
            imagePath={`/${username}/goal-story`}
            fileName={`page0127-${username}-goal.png`}
            title={`${currentYear} 독서 목표 달성`}
            sheetTitle='목표 달성 이미지 저장'
            triggerLabel='목표 달성 이미지 저장'
            downloadOnly
            loadingMessages={GOAL_STORY_LOADING}
          />
        ) : undefined
      }
    />
  );

  // 책장 제목은 지금 보는 범위를 그대로 말한다
  const shelfTitle = isAllView ? allShelfTitle : `${selectedYear}년 서재`;

  const deferShelf = !isOwner && isAllView && completedBooks.length > 0;
  const preview = (
    <ShelfListPreview
      books={completedBooks}
      bookHref={bookHref}
      title={shelfTitle}
    />
  );
  const list = (
    <Suspense fallback={preview}>
      <ShelfList
        isOwner={isOwner}
        title={shelfTitle}
        books={completedBooks}
        categories={stats.categoryReading}
        filters={filters}
        bookHref={bookHref}
        username={username}
        readingBooks={readingBooks}
        year={isAllView ? null : selectedYear}
        showNextSlot={isOwner && selectedYear === currentYear}
      />
    </Suspense>
  );
  const readingStrip = (maps?: ReadingMapLinks) => (
    <ReadingNowStrip
      books={readingBooks}
      readingMaps={maps}
      bookHref={bookHref}
      nudgeToday={isOwner ? today : undefined}
    />
  );
  const bookShelf = (
    <div className='space-y-6 py-6'>
      {/* 읽는 중인 책은 지도 조회와 필터를 기다리지 않는다. */}
      {isOwner && readingMaps ? (
        <DeferredLibrarySection
          data={readingMaps}
          pending={readingStrip()}
          failed={readingStrip()}
        >
          {readingStrip}
        </DeferredLibrarySection>
      ) : (
        readingStrip()
      )}

      <section
        style={{
          opacity: isFilterPending ? 0.6 : 1,
          transition: 'opacity 0.2s',
        }}
      >
        {deferShelf ? (
          <RenderWhenNear rootMargin='400px 0px' placeholder={preview}>
            {list}
          </RenderWhenNear>
        ) : (
          list
        )}
      </section>
    </div>
  );

  // 달마다 완독 권수 — 기록 묶음의 월별 완독 막대로 그린다
  const toMonthlyCounts = (source: BookStats) =>
    Array.from(
      { length: 12 },
      (_, i) => source.monthlyReading.find((m) => m.month === i + 1)?.count ?? 0
    );
  const monthlyCounts = toMonthlyCounts(stats);
  const calendarProps = {
    books: calendarBooks,
    pagesByMonth: visitorRecordStats?.calendarPagesByMonth,
    sentenceDraws: [],
    year: selectedYear,
    today,
    isOwner,
    bookHref,
    footerSlot: calendarFooterSlot,
    summaryLinks: calendarSummaryLinks,
    sentenceMonthCounts,
  };
  const calendarWith = (data?: LibrarySentenceData) => ({
    ...calendarProps,
    sentenceDraws: data?.draws ?? [],
    todaySlot: data?.todaySlot,
  });
  const emptyShelfCalendar = sentenceData && selectedYear === currentYear && (
    <DeferredLibrarySection data={sentenceData}>
      {(data) =>
        data.todaySlot && (
          <ReadingCalendar key={selectedYear} {...calendarWith(data)} />
        )
      }
    </DeferredLibrarySection>
  );
  const todayShortcut = sentenceData &&
    (isAllView || selectedYear === currentYear) && (
      <DeferredLibrarySection data={sentenceData}>
        {({ draws, todaySlot }) =>
          todaySlot &&
          !draws.some((draw) => draw.draw_date === today) && (
            <TodaySentenceBanner today={today} />
          )
        }
      </DeferredLibrarySection>
    );
  const yearlyTrendChart = (goals?: ReadingGoal[] | null) => (
    <YearlyTrendChart
      data={overallStats.yearlyTrend}
      goals={goals ?? undefined}
      onYearClick={setRecordYear}
    />
  );

  return (
    <>
      <section className='space-y-6'>
        <ViewTabs
          years={availableYears}
          selectedYear={selectedYear}
          isAllView={isAllView}
          onChange={onViewChange}
          wishlistCount={showWishlist ? wishlistBooks.length : undefined}
          isWishlistView={isWishlistView}
          additionalView={additionalView}
          goalYear={onSetGoal ? currentYear : undefined}
        />

        {additionalView?.active ? (
          additionalView.content
        ) : isWishlistView ? (
          /* ── 읽고 싶어요(위시리스트) 뷰 ── 서재와 분리된 별도 목록 */
          <>
            <WishlistShelf
              isOwner={isOwner}
              books={wishlistBooks}
              bookHref={bookHref}
              bingoOwnerId={isOwner ? bingoOwnerId : undefined}
              library={allBooks}
              canCheckLibrary={isOwner && canCheckLibrary}
            />
            {badgeSlot}
          </>
        ) : isAllView ? (
          /* ── 전체(누적) 뷰 ── 연도 보기와 같은 서재·기록·취향 세 묶음(HJ, 2026-11-24).
             방문자의 첫 화면이 전체가 되면서 길이가 문제가 됐다 → 같은 바로가기 탭으로 오간다.
             서재 = 지금까지 무엇을 읽었나 / 기록 = 해마다 얼마나 / 취향 = 어떤 독자인가 */
          <div className='space-y-6'>
            {emptyNotice}

            {isLibraryEmpty ? (
              // 빈 서재 — 묶음·탭 없이 예전처럼 "통계 미리 보기" 하나로 접는다(연도 보기와 같은 규칙)
              // 오늘의 문장 입구는 접히는 영역 밖에 둔다
              <>
                {todayShortcut}
                {collapseWhenEmpty(
                  <>
                    <ReadingJourneyCard data={overallStats.journey} />
                    <YearlyTrendChart data={overallStats.yearlyTrend} />
                    {bookShelf}
                  </>
                )}
                {badgeSlot}
              </>
            ) : (
              <>
                <LibrarySectionNav />

                <LibraryGroup id='library-shelf' title='서재'>
                  {todayShortcut}
                  {/* 올해 목표 한 줄 — 자세한 건 올해 탭에서(HJ, 2026-12-04) */}
                  <YearGoalStrip
                    year={currentYear}
                    today={today}
                    completed={currentYearStats.totalCompletedBooks}
                    target={currentGoalTarget}
                    isOwner={isOwner}
                    onSetGoal={onSetGoal}
                    onOpenYear={() => onViewChange(String(currentYear))}
                  />
                  <Card className='rounded-2xl bg-card py-6 shadow-none'>
                    <CardHeader>
                      <CardTitle>지금까지의 기록</CardTitle>
                    </CardHeader>
                    <CardContent className='space-y-4'>
                      {/* 완독 0권이면 방문자에게 0 숫자판 대신 한 줄 (읽는 중인 책은 위 스트립에 보인다) */}
                      {!isOwner && completedBooks.length === 0 ? (
                        <EmptyShelfNote
                          title='아직 다 읽은 책이 없어요'
                          description='다 읽은 책이 한 권씩 꽂히면 여기에 기록이 쌓여요.'
                        />
                      ) : (
                        <>
                          <ReadingJourneyCard
                            data={overallStats.journey}
                            completedTotal={stats.totalCompletedBooks}
                          />
                          {!isOwner &&
                            stats.totalCompletedBooks >
                              overallStats.journey.totalBooks && (
                              <p className='text-xs text-text-subtle'>
                                완독·쪽수·독서 시간은 비공개 책도 포함해요.
                                인생책은 공개한 책 기준이에요.
                              </p>
                            )}
                        </>
                      )}
                    </CardContent>
                  </Card>

                  {/* 인생책은 따로 칸을 두지 않는다 — 책장 표지에 왕관을 씌운다(HJ, 2026-11-24).
                      칸과 책장에 같은 표지가 두 번씩 늘어났다 */}
                  {bookShelf}
                </LibraryGroup>

                <LibraryGroup
                  id='library-record'
                  title='기록'
                  placeholder={<RecordPlaceholder />}
                >
                  {/* 올해 캘린더 + [연도별 완독 추이 | 전체 평점 분포](HJ, 2026-12-05).
                      추이 막대를 누르면 두 칸이 그 해 [월별 완독 | 평점 분포]로 바뀐다(recordYear).
                      전체 보기의 selectedYear 는 올해 책이 없으면 작년이라 캘린더 연도는 currentYear 로 못 박는다 */}
                  <LibraryReadingRecord
                    sentences={sentenceData}
                    key={currentYear}
                    calendar={{ ...calendarProps, year: currentYear }}
                    monthlyYear={recordYear ?? currentYear}
                    monthlyCounts={toMonthlyCounts(
                      recordYearStats ?? currentYearStats
                    )}
                    leftCard={
                      recordYear === null ? (
                        <Card className='rounded-2xl bg-card py-6 shadow-none'>
                          <CardHeader className='pb-4'>
                            <CardTitle>연도별 완독 추이</CardTitle>
                            <p className='text-sm text-muted-foreground'>
                              올해를 강조해 연도별 완독 권수를 비교해요
                            </p>
                          </CardHeader>
                          <CardContent className='pb-6'>
                            <RenderWhenNear
                              placeholder={<TrendChartSkeleton />}
                            >
                              {isOwner && readingGoals ? (
                                <DeferredLibrarySection
                                  data={readingGoals}
                                  pending={<TrendChartSkeleton />}
                                  failed={yearlyTrendChart()}
                                >
                                  {yearlyTrendChart}
                                </DeferredLibrarySection>
                              ) : (
                                yearlyTrendChart()
                              )}
                            </RenderWhenNear>
                          </CardContent>
                        </Card>
                      ) : undefined
                    }
                    pairHeader={
                      recordYear !== null && (
                        <div className='flex items-center gap-2'>
                          <Button
                            type='button'
                            variant='ghost'
                            size='sm'
                            className='-ml-2 gap-1 text-text-subtle'
                            onClick={() => setRecordYear(null)}
                          >
                            <ChevronLeft aria-hidden className='size-4' />
                            연도별
                          </Button>
                          <p className='text-sm font-medium text-text-strong'>
                            {recordYear}년 기록
                          </p>
                        </div>
                      )
                    }
                    ratingCard={
                      <Card className='rounded-2xl bg-card py-6 shadow-none'>
                        <CardHeader className='pb-4'>
                          <CardTitle>
                            {recordYear === null
                              ? '평점 분포'
                              : `${recordYear}년 평점 분포`}
                          </CardTitle>
                          <p className='text-sm text-muted-foreground'>
                            {recordYear === null
                              ? '전체 완독 기준이에요'
                              : `${recordYear}년 완독 기준이에요`}
                          </p>
                        </CardHeader>
                        <CardContent className='pb-6'>
                          <OverallDistribution
                            ratings={
                              visitorRecordYearStats?.ratingReading ??
                              recordYearStats?.ratingReading ??
                              overallStats.ratingDistribution
                            }
                          />
                        </CardContent>
                      </Card>
                    }
                  />
                </LibraryGroup>

                <LibraryGroup
                  id='library-taste'
                  title='취향'
                  placeholder={<BalancePlaceholder />}
                >
                  <LibraryBalance
                    books={books}
                    aggregate={visitorRecordStats?.balance}
                  />
                  {badgeSlot}
                </LibraryGroup>
              </>
            )}
          </div>
        ) : /* ── 연도 뷰 ── 서재 · 기록 · 취향 세 묶음(HJ, 2026-11-11)
             서재 = 무엇을 읽고 있고 읽었나 / 기록 = 언제 읽었나 / 취향 = 어떤 독자인가.
             전부 펼쳐 두고, 위의 바로가기 탭으로 묶음 사이를 오간다(접지 않는다 — HJ) */
        isLibraryEmpty ? (
          <div className='space-y-6'>
            {emptyNotice}
            {/* 빈 서재여도 오늘의 문장은 펼칠 수 있어야 한다 — 접히는 영역 밖에 둔다 */}
            {emptyShelfCalendar}
            {isGoalPinned && yearSummary}
            {collapseWhenEmpty(
              <>
                {!isGoalPinned && yearSummary}
                {bookShelf}
                <RatingSummaryCard
                  year={selectedYear}
                  ratings={
                    visitorYearStats?.ratingReading ?? stats.ratingReading
                  }
                  averageRating={
                    visitorYearStats?.averageRating ?? stats.averageRating
                  }
                  total={stats.totalCompletedBooks}
                  lifeBooks={[]}
                  bookHref={bookHref}
                  onRatingClick={
                    visitorYearStats ? undefined : handleRatingClick
                  }
                />
                <LibraryBalance
                  books={allBooks}
                  aggregate={visitorYearStats?.balance}
                  year={selectedYear}
                  currentYear={currentYear}
                />
              </>
            )}
            {badgeSlot}
          </div>
        ) : (
          <div className='space-y-6'>
            <LibrarySectionNav />

            <LibraryGroup id='library-shelf' title='서재'>
              {todayShortcut}
              {yearSummary}
              {bookShelf}
            </LibraryGroup>

            <LibraryGroup id='library-record' title='기록'>
              {/* 캘린더 + [월별 완독 | 평점 분포] — 막대를 누르면 캘린더가 그 달로(상태는 ReadingRecord) */}
              <LibraryReadingRecord
                sentences={sentenceData}
                key={selectedYear}
                calendar={calendarProps}
                monthlyCounts={monthlyCounts}
                ratingCard={
                  <RatingSummaryCard
                    year={selectedYear}
                    ratings={
                      visitorYearStats?.ratingReading ?? stats.ratingReading
                    }
                    averageRating={
                      visitorYearStats?.averageRating ?? stats.averageRating
                    }
                    total={stats.totalCompletedBooks}
                    lifeBooks={completedBooks.filter(
                      (book) => book.is_life_book
                    )}
                    bookHref={bookHref}
                    onRatingClick={
                      visitorYearStats ? undefined : handleRatingClick
                    }
                  />
                }
              />
            </LibraryGroup>

            <LibraryGroup id='library-taste' title='취향'>
              <LibraryBalance
                books={allBooks}
                aggregate={visitorYearStats?.balance}
                year={selectedYear}
                currentYear={currentYear}
              />
              {badgeSlot}
            </LibraryGroup>
          </div>
        )}
      </section>
    </>
  );
};

type LibraryGroupProps = {
  id: string;
  title: string;
  placeholder?: ReactNode;
  children: ReactNode;
};

/** 서재·기록·취향 한 묶음 — 바로가기 탭이 id 로 내려온다(헤더+탭 줄만큼 띄워 멈춘다) */
const LibraryGroup = ({
  id,
  title,
  placeholder,
  children,
}: LibraryGroupProps) => (
  <section
    id={id}
    aria-labelledby={`${id}-heading`}
    // 취향으로 바로 이동하면 화면 맨 위에 기록의 끝이 조금 보인다.
    // 달력 높이가 바뀔 때 기록 대신 취향 제목을 스크롤 기준으로 잡는다.
    style={id === 'library-record' ? { overflowAnchor: 'none' } : undefined}
    className='scroll-mt-32 space-y-4'
  >
    <h2
      id={`${id}-heading`}
      className='pt-2 text-lg font-bold text-text-strong'
    >
      {title}
    </h2>
    {placeholder ? (
      <RenderWhenNear
        className='space-y-6'
        placeholder={placeholder}
        rootMargin='600px 0px'
      >
        {children}
      </RenderWhenNear>
    ) : (
      <div className='space-y-6'>{children}</div>
    )}
  </section>
);
