import { type ReactNode, Suspense } from 'react';

import { Skeleton } from '@repo/ui';

import {
  type DateRange,
  kstToday,
  parseDateRange,
  type RangeSearchParams,
} from '@/shared/lib/admin/dateRange';

import { getGaEvents } from '@/features/admin-analytics/api/getGaEvents';
import { getGaEventTimeline } from '@/features/admin-analytics/api/getGaEventTimeline';
import { getGaRealtime } from '@/features/admin-analytics/api/getGaRealtime';
import { getGaReports } from '@/features/admin-analytics/api/getGaReports';
import { getClarityDays } from '@/features/admin-analytics/api/getMetricSnapshots';
import { getSearchQueries } from '@/features/admin-analytics/api/getSearchQueries';
import { getSearchTrend } from '@/features/admin-analytics/api/getSearchTrend';
import { getSignupChannels } from '@/features/admin-analytics/api/getSignupChannels';
import { ClarityPanel } from '@/features/admin-analytics/ui/ClarityPanel';
import { EventFunnelPanel } from '@/features/admin-analytics/ui/EventFunnelPanel';
import { EventTimelinePanel } from '@/features/admin-analytics/ui/EventTimelinePanel';
import {
  GaInsightsView,
  Section,
} from '@/features/admin-analytics/ui/GaInsightsView';
import { HeroAbPanel } from '@/features/admin-analytics/ui/HeroAbPanel';
import { RealtimePanel } from '@/features/admin-analytics/ui/RealtimePanel';
import { SearchQueryTable } from '@/features/admin-analytics/ui/SearchQueryTable';
import { SearchTrendChart } from '@/features/admin-analytics/ui/SearchTrendChart';
import { SetupNotice } from '@/features/admin-analytics/ui/SetupNotice';
import { SignupChannelPanel } from '@/features/admin-analytics/ui/SignupChannelPanel';
import {
  getAdminEvents,
  getRecentAdminEvents,
} from '@/features/admin-events/api/getAdminEvents';
import { AdminEventsPanel } from '@/features/admin-events/ui/AdminEventsPanel';

import { PartialDayNotice } from '@/widgets/admin/ui/PartialDayNotice';
import { PeriodPicker } from '@/widgets/admin/ui/PeriodPicker';

// 매 요청마다 GA 를 새로 조회한다 — 관리자만 보는 화면이라 호출 수가 적다
export const dynamic = 'force-dynamic';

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
  const searchPromise = getSearchQueries(range);
  const searchTrendPromise = getSearchTrend(range);
  // Clarity 는 화면에서 부르지 않는다 — 크론이 쌓은 하루치(DB)만 읽는다(하루 10번 한도)
  const clarityPromise = getClarityDays(range);
  // 운영 기록(인스타 공유 등) — DB 라 GA 한도와 무관, 나란히
  const notesPromise = getAdminEvents(range);
  // 실제 가입자의 첫 방문 출처 — DB 라 GA 한도와 무관, 나란히
  const signupChannelsPromise = getSignupChannels(range);
  // 실시간은 기간과 무관하고 쿼터도 따로라 보고서를 기다리지 않는다
  const realtimePromise = getGaRealtime();

  return (
    <section className='space-y-6'>
      <div>
        <h1 className='text-base font-medium'>유입분석</h1>
        <p className='mt-1 text-sm text-text-subtle'>
          {range.label}({range.from} ~ {range.to}) · GA4 · Search Console.
          검색어는 2~3일 늦게 들어와 마지막 며칠이 비는 게 정상입니다.{' '}
          <a
            href='https://analytics.google.com/'
            target='_blank'
            rel='noopener noreferrer'
            className='underline'
          >
            GA 콘솔에서 더 보기
          </a>
        </p>
      </div>

      <Suspense fallback={<Skeleton className='h-20' />}>
        <RealtimeBlock promise={realtimePromise} />
      </Suspense>

      <PeriodPicker
        basePath='/admin/analytics'
        range={range}
        maxDate={kstToday(now)}
      />

      {range.includesToday && <PartialDayNotice />}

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

      {/* key: 기간을 바꾸면 이전 기간 숫자 대신 다시 스켈레톤을 보여 준다 */}
      <Suspense
        key={`ga-${range.from}-${range.to}`}
        fallback={<BlockSkeleton tall />}
      >
        <GaReportsBlock
          promise={gaPromise}
          notesPromise={notesPromise}
          range={range}
          signupSlot={
            // 가입자 출처는 DB 라 GA 보다 먼저 올 수 있다 — 따로 흘려 넣는다
            <Suspense
              key={`signup-${range.from}-${range.to}`}
              fallback={<Skeleton className='h-32' />}
            >
              <SignupChannelBlock promise={signupChannelsPromise} />
            </Suspense>
          }
        />
      </Suspense>

      <Section title='어떤 이벤트가 언제 났나?' cols={1}>
        <Suspense
          key={`tl-${range.from}-${range.to}`}
          fallback={<Skeleton className='h-64' />}
        >
          <EventTimelineBlock promise={timelinePromise} />
        </Suspense>
      </Section>

      <Section title='가입 유도가 효과 있나?' cols={1}>
        <Suspense
          key={`ev-${range.from}-${range.to}`}
          fallback={<BlockSkeleton />}
        >
          <GaEventsBlock promise={eventsPromise} range={range} />
        </Suspense>
      </Section>

      <div id='search' className='scroll-mt-4'>
        <Section title='구글 검색에서 보이나?' cols={1}>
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
        </Section>
      </div>

      <div id='clarity' className='scroll-mt-4'>
        <Section title='화면에서 헤매나? (Clarity)' cols={1}>
          <Suspense
            key={`cl-${range.from}-${range.to}`}
            fallback={<Skeleton className='h-40' />}
          >
            <ClarityBlock promise={clarityPromise} />
          </Suspense>
        </Section>
      </div>
    </section>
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
}: {
  promise: ReturnType<typeof getSignupChannels>;
}) => <SignupChannelPanel result={await promise} />;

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

const GaReportsBlock = async ({
  promise,
  notesPromise,
  range,
  signupSlot,
}: {
  promise: ReturnType<typeof getGaReports>;
  notesPromise: ReturnType<typeof getAdminEvents>;
  range: DateRange;
  signupSlot: ReactNode;
}) => {
  const [ga, notes] = await Promise.all([promise, notesPromise]);
  return ga.status === 'ok' ? (
    <GaInsightsView
      reports={ga.reports}
      range={range}
      previousSummary={ga.previousSummary}
      comparableSummary={ga.comparableSummary}
      events={notes ?? []}
      signupSlot={signupSlot}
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
    <div className='space-y-3'>
      <EventFunnelPanel
        range={events.current}
        previous={events.previous}
        comparable={events.comparable}
        excludesToday={range.includesToday && events.comparable}
        events={events.events}
        ctaLocations={events.ctaLocations}
        dbSignups={events.dbSignups}
      />
      {/* 히어로 A/B 는 HERO_AB 가 꺼진 뒤로 새 데이터가 없다 — 지난 결과만 접어 둔다 */}
      <details className='rounded-lg border border-line'>
        <summary className='cursor-pointer select-none p-3 text-sm font-medium'>
          홈 히어로 A/B (지난 실험)
        </summary>
        <div className='border-t border-line p-3'>
          <HeroAbPanel range={range} rows={events.heroAb} />
        </div>
      </details>
    </div>
  ) : (
    <SetupNotice
      source='GA4'
      missing={events.status === 'unconfigured' ? events.missing : undefined}
      error={events.status === 'error' ? events.message : undefined}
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

const SearchBlock = async ({
  promise,
}: {
  promise: ReturnType<typeof getSearchQueries>;
}) => {
  const search = await promise;
  return search.status === 'ok' ? (
    <SearchQueryTable rows={search.rows} />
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
}: {
  promise: ReturnType<typeof getClarityDays>;
}) => <ClarityPanel days={await promise} />;
