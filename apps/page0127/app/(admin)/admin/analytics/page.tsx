import { Suspense } from 'react';

import { Skeleton } from '@repo/ui';
import {
  CalendarDays,
  ListChecks,
  LoaderCircle,
  MousePointer2,
  Search,
} from 'lucide-react';

import {
  type DateRange,
  kstToday,
  parseDateRange,
  type RangeSearchParams,
} from '@/shared/lib/admin/dateRange';

import { storyPath } from '@/entities/story/model/paths';
import { getPublishedStories } from '@/entities/story/server';

import { getAuthEntryCompletions } from '@/features/admin-analytics/api/getAuthEntryCompletions';
import { getBookPageTitles } from '@/features/admin-analytics/api/getBookPageTitles';
import { getGaEvents } from '@/features/admin-analytics/api/getGaEvents';
import { getGaEventTimeline } from '@/features/admin-analytics/api/getGaEventTimeline';
import { getGaRealtime } from '@/features/admin-analytics/api/getGaRealtime';
import { getGaReports } from '@/features/admin-analytics/api/getGaReports';
import { getClarityDays } from '@/features/admin-analytics/api/getMetricSnapshots';
import { getSearchQueries } from '@/features/admin-analytics/api/getSearchQueries';
import { getSearchTrend } from '@/features/admin-analytics/api/getSearchTrend';
import { getSignupChannels } from '@/features/admin-analytics/api/getSignupChannels';
import { getStoryPollFunnels } from '@/features/admin-analytics/api/getStoryPollFunnels';
import { summarizeClarityRange } from '@/features/admin-analytics/lib/clarity';
import {
  AnalyticsDisclosure,
  AnalyticsDisclosureControls,
  AnalyticsDisclosureGroup,
  AnalyticsMetric,
} from '@/features/admin-analytics/ui/AnalyticsDisclosure';
import { AuthEntryCompletionPanel } from '@/features/admin-analytics/ui/AuthEntryCompletionPanel';
import { ClarityPanel } from '@/features/admin-analytics/ui/ClarityPanel';
import {
  EventFunnelPanel,
  LoginPromptPanel,
} from '@/features/admin-analytics/ui/EventFunnelPanel';
import { EventTimelinePanel } from '@/features/admin-analytics/ui/EventTimelinePanel';
import {
  GaInsightsView,
  GaTrafficTrend,
  Section,
} from '@/features/admin-analytics/ui/GaInsightsView';
import { GaVisitMetrics } from '@/features/admin-analytics/ui/GaVisitMetrics';
import { HeroAbPanel } from '@/features/admin-analytics/ui/HeroAbPanel';
import { RealtimePanel } from '@/features/admin-analytics/ui/RealtimePanel';
import { SearchQueryTable } from '@/features/admin-analytics/ui/SearchQueryTable';
import { SearchTrendChart } from '@/features/admin-analytics/ui/SearchTrendChart';
import { SetupNotice } from '@/features/admin-analytics/ui/SetupNotice';
import { SignupChannelPanel } from '@/features/admin-analytics/ui/SignupChannelPanel';
import { StoryPollFunnelPanel } from '@/features/admin-analytics/ui/StoryPollFunnelPanel';
import { TrafficSourcesDisclosure } from '@/features/admin-analytics/ui/TrafficSourcesDisclosure';
import {
  getAdminEvents,
  getRecentAdminEvents,
} from '@/features/admin-events/api/getAdminEvents';
import { AdminEventsPanel } from '@/features/admin-events/ui/AdminEventsPanel';

import { PeriodPicker } from '@/widgets/admin/ui/PeriodPicker';

// 매 요청마다 GA 를 새로 조회한다 — 관리자만 보는 화면이라 호출 수가 적다
export const dynamic = 'force-dynamic';

const loadPageTitles = async () =>
  new Map(
    (await getPublishedStories().catch(() => [])).map((story) => [
      storyPath(story.slug),
      story.title,
    ])
  );

type PageTitlesPromise = ReturnType<typeof loadPageTitles>;

type AdminAnalyticsPageProps = { searchParams: Promise<RangeSearchParams> };

/**
 * 유입분석 — 머리말·기간 선택은 바로 그리고, 외부 API 를 기다리는 칸은 Suspense 로 흘려 보낸다.
 *
 * 예전에는 GA 보고서 → GA 이벤트(차례) + Search Console 을 전부 받은 뒤에야 화면이 나와
 * 메뉴를 눌러도 몇 초간 아무 반응이 없었다. 이제 받는 대로 칸마다 채워진다.
 */
export default async function AdminAnalyticsPage({
  searchParams,
}: AdminAnalyticsPageProps) {
  const now = new Date();
  const range = parseDateRange(await searchParams, now);

  // GA 두 조회는 차례로 보낸다: 동시에 보내면 보고서 배치 4개 + 이벤트 3개가 한꺼번에 나가
  // GA 속성의 동시 요청 한도에 걸린다(429 Exhausted concurrent requests quota, 2026-10-23).
  // 그래서 이벤트 칸은 보고서 Promise 를 받아 끝나길 기다린 뒤 시작한다.
  // Search Console 은 GA 한도와 무관해서 나란히 둔다
  const gaPromise = getGaReports(range);
  const eventsPromise = gaPromise.then(() => getGaEvents(range));
  // 이벤트 현황도 같은 이유로 깔때기 다음에 — 실패해도 앞 칸은 이미 그려져 있다
  const timelinePromise = eventsPromise.then(() =>
    getGaEventTimeline(range, now)
  );
  const pollFunnelPromise = timelinePromise.then(() => getStoryPollFunnels(range));
  const searchPromise = getSearchQueries(range);
  const searchTrendPromise = getSearchTrend(range);
  // Clarity 는 화면에서 부르지 않는다 — 크론이 쌓은 하루치(DB)만 읽는다(하루 10번 한도)
  const clarityPromise = getClarityDays(range);
  // 운영 기록(인스타 공유 등) — DB 라 GA 한도와 무관, 나란히
  const notesPromise = getAdminEvents(range);
  // 실제 가입자의 첫 방문 출처 — DB 라 GA 한도와 무관, 나란히
  const signupChannelsPromise = getSignupChannels(range);
  const authCompletionsPromise = getAuthEntryCompletions(range);
  const pageTitles = loadPageTitles();
  // 실시간은 기간과 무관하고 쿼터도 따로라 보고서를 기다리지 않는다
  const realtimePromise = getGaRealtime();

  return (
    <AnalyticsDisclosureGroup>
      <section className='space-y-6'>
        <header className='flex flex-wrap items-center justify-between gap-2'>
          <h1 className='text-base font-medium'>유입분석</h1>
          <AnalyticsDisclosureControls />
        </header>

        <Suspense fallback={null}>
          <RealtimeBlock promise={realtimePromise} />
        </Suspense>

        <div className='space-y-2'>
          <PeriodPicker
            basePath='/admin/analytics'
            range={range}
            maxDate={kstToday(now)}
          />
          {range.includesToday && (
            <p role='note' className='text-xs text-text-subtle'>
              오늘 집계 중
              {range.days > 1 && ' · 기간 비교는 집계가 끝난 날짜 기준'}
            </p>
          )}
        </div>

        <section id='visitor-trend' className='scroll-mt-4 space-y-2'>
          <h2 className='text-sm font-medium'>방문자 추이</h2>
          <Suspense
            key={`trend-${range.from}-${range.to}`}
            fallback={
              <div className='relative'>
                <Skeleton className='h-64' aria-hidden />
                <span
                  role='status'
                  className='absolute inset-0 flex items-center justify-center gap-2 text-sm font-medium text-text-body'
                >
                  <LoaderCircle
                    className='size-4 motion-safe:animate-spin'
                    aria-hidden
                  />
                  {range.label} 방문자 추이 불러오는 중…
                </span>
              </div>
            }
          >
            <VisitorOverviewBlock
              promise={gaPromise}
              notesPromise={notesPromise}
              range={range}
            />
          </Suspense>
        </section>

        <section id='signup-entry' className='scroll-mt-4 space-y-3'>
          <h2 className='text-sm font-semibold'>로그인·가입 유입</h2>
          <div className='grid gap-3 lg:grid-cols-3'>
            <div className='min-w-0 lg:col-span-2'>
              <Suspense
                key={`signup-${range.from}-${range.to}`}
                fallback={<Skeleton className='h-28' />}
              >
                <SignupChannelBlock
                  promise={signupChannelsPromise}
                  pageTitles={pageTitles}
                />
              </Suspense>
            </div>
            <Suspense
              key={`login-prompts-${range.from}-${range.to}`}
              fallback={<Skeleton className='h-28' />}
            >
              <LoginPromptBlock promise={eventsPromise} range={range} />
            </Suspense>
          </div>
          <Suspense
            key={`auth-completions-${range.from}-${range.to}`}
            fallback={<Skeleton className='h-24' />}
          >
            <AuthEntryCompletionBlock promise={authCompletionsPromise} />
          </Suspense>
          <Suspense
            key={range.from + range.to}
            fallback={<Skeleton className='h-12' />}
          >
            <TrafficSourcesBlock promise={gaPromise} />
          </Suspense>
        </section>

        {/* key: 기간을 바꾸면 이전 기간 숫자 대신 다시 스켈레톤을 보여 준다 */}
        <Suspense
          key={`ga-${range.from}-${range.to}`}
          fallback={<BlockSkeleton tall />}
        >
          <GaReportsBlock
            promise={gaPromise}
            range={range}
            pageTitles={pageTitles}
          />
        </Suspense>

        <div className='space-y-2'>
          <AnalyticsDisclosure
            title='이벤트·가입 행동'
            icon={<ListChecks />}
            summary={
              <>
                <Suspense
                  key={'timeline-' + range.from + range.to}
                  fallback={
                    <span
                      aria-hidden
                      className='inline-block h-4 w-24 rounded bg-muted motion-safe:animate-pulse'
                    />
                  }
                >
                  <EventTimelineHeadline promise={timelinePromise} />
                </Suspense>
                <Suspense
                  key={'signup-head-' + range.from + range.to}
                  fallback={
                    <span
                      aria-hidden
                      className='inline-block h-4 w-24 rounded bg-muted motion-safe:animate-pulse'
                    />
                  }
                >
                  <SignupHeadline promise={eventsPromise} />
                </Suspense>
              </>
            }
          >
            <Section title='가입 관련 행동 비교' cols={1}>
              <Suspense
                key={`ev-${range.from}-${range.to}`}
                fallback={<Skeleton className='h-40' />}
              >
                <GaEventsBlock promise={eventsPromise} range={range} />
              </Suspense>
            </Section>
            <Section title='책 이야기 투표 퍼널' cols={1}>
              <Suspense
                key={`poll-${range.from}-${range.to}`}
                fallback={<Skeleton className='h-40' />}
              >
                <StoryPollFunnelBlock promise={pollFunnelPromise} pageTitles={pageTitles} />
              </Suspense>
            </Section>
            <Section title='이벤트 발생 내역' cols={1}>
              <Suspense
                key={`tl-${range.from}-${range.to}`}
                fallback={<Skeleton className='h-40' />}
              >
                <EventTimelineBlock promise={timelinePromise} />
              </Suspense>
            </Section>
          </AnalyticsDisclosure>

          <AnalyticsDisclosure
            id='search'
            title='구글 검색'
            icon={<Search />}
            summary={
              <Suspense
                key={'search-head-' + range.from + range.to}
                fallback={
                  <span
                    aria-hidden
                    className='inline-block h-4 w-24 rounded bg-muted motion-safe:animate-pulse'
                  />
                }
              >
                <SearchHeadline promise={searchTrendPromise} />
              </Suspense>
            }
          >
            <p className='text-xs text-text-subtle'>
              검색 데이터는 2~3일 늦게 들어와요.
            </p>
            <Suspense
              key={`st-${range.from}-${range.to}`}
              fallback={<Skeleton className='h-48' />}
            >
              <SearchTrendBlock promise={searchTrendPromise} />
            </Suspense>
            <Suspense
              key={`sc-${range.from}-${range.to}`}
              fallback={<BlockSkeleton />}
            >
              <SearchBlock promise={searchPromise} />
            </Suspense>
          </AnalyticsDisclosure>

          <AnalyticsDisclosure
            id='clarity'
            title='페이지 이용 문제 (Clarity)'
            icon={<MousePointer2 />}
            summary={
              <Suspense
                key={'clarity-head-' + range.from + range.to}
                fallback={
                  <span
                    aria-hidden
                    className='inline-block h-4 w-24 rounded bg-muted motion-safe:animate-pulse'
                  />
                }
              >
                <ClarityHeadline promise={clarityPromise} />
              </Suspense>
            }
          >
            <Suspense
              key={`cl-${range.from}-${range.to}`}
              fallback={<Skeleton className='h-40' />}
            >
              <ClarityBlock promise={clarityPromise} pageTitles={pageTitles} />
            </Suspense>
          </AnalyticsDisclosure>

          <AnalyticsDisclosure
            title='운영 기록·지난 실험'
            icon={<CalendarDays />}
          >
            <Suspense
              key={`notes-${range.from}-${range.to}`}
              fallback={<Skeleton className='h-24' />}
            >
              <NotesBlock
                promise={notesPromise}
                range={range}
                today={kstToday(now)}
              />
            </Suspense>
            <Suspense
              key={'experiment-' + range.from + range.to}
              fallback={
                <span
                  aria-hidden
                  className='inline-block h-4 w-24 rounded bg-muted motion-safe:animate-pulse'
                />
              }
            >
              <PastExperimentBlock promise={eventsPromise} range={range} />
            </Suspense>
          </AnalyticsDisclosure>
        </div>
      </section>
    </AnalyticsDisclosureGroup>
  );
}

const BlockSkeleton = ({ tall = false }: { tall?: boolean }) => (
  <div className='space-y-3' aria-busy='true' aria-label='불러오는 중'>
    <div className='grid gap-3 sm:grid-cols-4'>
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className='h-16' />
      ))}
    </div>
    <Skeleton className={tall ? 'h-64' : 'h-32'} />
  </div>
);

const RealtimeBlock = async ({
  promise,
}: {
  promise: ReturnType<typeof getGaRealtime>;
}) => <RealtimePanel result={await promise} />;

const SignupChannelBlock = async ({
  promise,
  pageTitles,
}: {
  promise: ReturnType<typeof getSignupChannels>;
  pageTitles: PageTitlesPromise;
}) => {
  const [result, titles] = await Promise.all([promise, pageTitles]);
  return <SignupChannelPanel result={result} pageTitles={titles} />;
};

const StoryPollFunnelBlock = async ({
  promise,
  pageTitles,
}: {
  promise: ReturnType<typeof getStoryPollFunnels>;
  pageTitles: PageTitlesPromise;
}) => {
  const [result, titles] = await Promise.all([promise, pageTitles]);
  return <StoryPollFunnelPanel result={result} pageTitles={titles} />;
};

const AuthEntryCompletionBlock = async ({
  promise,
}: {
  promise: ReturnType<typeof getAuthEntryCompletions>;
}) => <AuthEntryCompletionPanel pages={await promise} />;

const LoginPromptBlock = async ({
  promise,
  range,
}: {
  promise: ReturnType<typeof getGaEvents>;
  range: DateRange;
}) => {
  const result = await promise;
  return (
    <LoginPromptPanel
      rows={result.status === 'ok' ? result.selectedCtaLocations : null}
      range={range}
    />
  );
};

const NotesBlock = async ({
  promise,
  range,
  today,
}: {
  promise: ReturnType<typeof getAdminEvents>;
  range: DateRange;
  today: string;
}) => {
  const [events, recent] = await Promise.all([promise, getRecentAdminEvents()]);
  return (
    <AdminEventsPanel
      events={events}
      recent={recent}
      from={range.from}
      to={range.to}
      today={today}
    />
  );
};

const VisitorOverviewBlock = async ({
  promise,
  notesPromise,
  range,
}: {
  promise: ReturnType<typeof getGaReports>;
  notesPromise: ReturnType<typeof getAdminEvents>;
  range: DateRange;
}) => {
  const [result, notes] = await Promise.all([promise, notesPromise]);
  return result.status === 'ok' ? (
    <>
      <GaTrafficTrend
        reports={result.reports}
        range={range}
        events={notes ?? []}
      />
      <GaVisitMetrics reports={result.reports} comparison={result.comparison} />
    </>
  ) : (
    <p className='text-xs text-text-subtle'>방문자 추이를 불러오지 못했어요.</p>
  );
};

const TrafficSourcesBlock = async ({
  promise,
}: {
  promise: ReturnType<typeof getGaReports>;
}) => {
  const result = await promise;
  return result.status === 'ok' ? (
    <TrafficSourcesDisclosure reports={result.reports} />
  ) : null;
};

const GaReportsBlock = async ({
  promise,
  range,
  pageTitles,
}: {
  promise: ReturnType<typeof getGaReports>;
  range: DateRange;
  pageTitles: PageTitlesPromise;
}) => {
  const [ga, titles] = await Promise.all([promise, pageTitles]);
  const books =
    ga.status === 'ok'
      ? await getBookPageTitles(
          [...ga.reports.pages.rows, ...ga.reports.landingBounce.rows].map(
            (row) => row.raw[0]
          )
        )
      : new Map<string, string>();
  return ga.status === 'ok' ? (
    <GaInsightsView
      reports={ga.reports}
      range={range}
      pageTitles={new Map([...titles, ...books])}
    />
  ) : (
    <SetupNotice
      source='GA4'
      missing={ga.status === 'unconfigured' ? ga.missing : undefined}
      error={ga.status === 'error' ? ga.message : undefined}
    />
  );
};

const GaEventsBlock = async ({
  promise,
  range,
}: {
  promise: ReturnType<typeof getGaEvents>;
  range: DateRange;
}) => {
  const events = await promise;
  return events.status === 'ok' ? (
    <EventFunnelPanel
      range={events.current}
      previous={events.previous}
      comparable={events.comparable}
      excludesToday={range.includesToday && events.comparable}
      events={events.events}
      ctaLocations={events.ctaLocations}
      dbSignups={events.dbSignups}
    />
  ) : (
    <SetupNotice
      source='GA4'
      missing={events.status === 'unconfigured' ? events.missing : undefined}
      error={events.status === 'error' ? events.message : undefined}
    />
  );
};

const PastExperimentBlock = async ({
  promise,
  range,
}: {
  promise: ReturnType<typeof getGaEvents>;
  range: DateRange;
}) => {
  const events = await promise;
  return events.status === 'ok' &&
    events.heroAb?.some((row) => row.a > 0 || row.b > 0) ? (
    <HeroAbPanel range={range} rows={events.heroAb} />
  ) : null;
};

const SignupHeadline = async ({
  promise,
}: {
  promise: ReturnType<typeof getGaEvents>;
}) => {
  const events = await promise;
  const signupCount =
    events.status === 'ok' ? events.dbSignups?.current : undefined;
  return signupCount === undefined ? null : (
    <AnalyticsMetric
      label='비교 기간 신규 가입'
      value={`${count(signupCount)}명`}
    />
  );
};

const EventTimelineBlock = async ({
  promise,
}: {
  promise: ReturnType<typeof getGaEventTimeline>;
}) => {
  const result = await promise;
  return result.status === 'ok' ? (
    <EventTimelinePanel result={result} />
  ) : (
    <SetupNotice
      source='GA4'
      missing={result.status === 'unconfigured' ? result.missing : undefined}
      error={result.status === 'error' ? result.message : undefined}
    />
  );
};

const EventTimelineHeadline = async ({
  promise,
}: {
  promise: ReturnType<typeof getGaEventTimeline>;
}) => {
  const result = await promise;
  if (result.status !== 'ok') return null;
  const total = result.daily
    .flatMap((group) => group.rows)
    .reduce((sum, row) => sum + row.total, 0);
  return <AnalyticsMetric label='이벤트 발생' value={`${count(total)}회`} />;
};

const count = (value: number) => value.toLocaleString('ko-KR');

const SearchHeadline = async ({
  promise,
}: {
  promise: ReturnType<typeof getSearchTrend>;
}) => {
  const result = await promise;
  if (result.status !== 'ok') return '검색 데이터를 불러오지 못했어요.';
  if (!result.lastDate) return '선택 기간의 검색 기록이 없어요.';
  const totals = result.all.reduce(
    (sum, point) => ({
      impressions: sum.impressions + point.impressions,
      clicks: sum.clicks + point.clicks,
    }),
    { impressions: 0, clicks: 0 }
  );
  return (
    <>
      <AnalyticsMetric label='노출' value={`${count(totals.impressions)}회`} />
      <AnalyticsMetric label='클릭' value={`${count(totals.clicks)}회`} />
    </>
  );
};

const ClarityHeadline = async ({
  promise,
}: {
  promise: ReturnType<typeof getClarityDays>;
}) => {
  const days = await promise;
  if (days === null) return '이용 기록을 불러오지 못했어요.';
  if (!days.length) return '선택 기간의 이용 기록이 없어요.';
  const { sessions, problems } = summarizeClarityRange(days);
  const quickback = problems.QuickbackClick;
  return (
    <>
      <AnalyticsMetric label='수집' value={`${count(sessions)}세션`} />
      {quickback !== null && (
        <AnalyticsMetric
          label='빠른 뒤로가기'
          value={`${quickback.toFixed(1)}%`}
        />
      )}
    </>
  );
};

const SearchBlock = async ({
  promise,
}: {
  promise: ReturnType<typeof getSearchQueries>;
}) => {
  const search = await promise;
  return search.status === 'ok' ? (
    <SearchQueryTable rows={search.rows} showLowImpressionLabel />
  ) : (
    <SetupNotice
      source='Search Console'
      missing={search.status === 'unconfigured' ? search.missing : undefined}
      error={search.status === 'error' ? search.message : undefined}
    />
  );
};

const SearchTrendBlock = async ({
  promise,
}: {
  promise: ReturnType<typeof getSearchTrend>;
}) => {
  const r = await promise;
  return r.status === 'ok' ? (
    <SearchTrendChart all={r.all} blog={r.blog} lastDate={r.lastDate} />
  ) : (
    <SetupNotice
      source='Search Console'
      missing={r.status === 'unconfigured' ? r.missing : undefined}
      error={r.status === 'error' ? r.message : undefined}
    />
  );
};

const ClarityBlock = async ({
  promise,
  pageTitles,
}: {
  promise: ReturnType<typeof getClarityDays>;
  pageTitles: PageTitlesPromise;
}) => {
  const [days, titles] = await Promise.all([promise, pageTitles]);
  return <ClarityPanel days={days} pageTitles={titles} />;
};
