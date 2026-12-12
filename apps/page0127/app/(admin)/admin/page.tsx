import { Suspense } from 'react';

import Link from 'next/link';

import { ErrorBoundary } from '@repo/ui';

import { MONTHLY_BUDGET_KRW, USD_TO_KRW } from '@/shared/lib/admin/config';
import {
  changeRate,
  type DateRange,
  kstToday,
  parseDateRange,
  type RangeSearchParams,
  shortDate,
  toRangeQuery,
} from '@/shared/lib/admin/dateRange';

import { getGaEventTotals } from '@/features/admin-analytics/api/getGaEventTotals';
import { getAiCosts } from '@/features/admin-costs/api/getAiCosts';
import { getCostSummary } from '@/features/admin-costs/api/getCostSummary';
import {
  budgetBasisCents,
  computeBudgetUsage,
} from '@/features/admin-costs/lib/cost';
import { getAdminEvents } from '@/features/admin-events/api/getAdminEvents';
import { getFeatureUsage } from '@/features/admin-overview/api/getFeatureUsage';
import { getFunnel } from '@/features/admin-overview/api/getFunnel';
import {
  type AdminOverview,
  getOverview,
} from '@/features/admin-overview/api/getOverview';
import { getRetention } from '@/features/admin-overview/api/getRetention';
import { getTrends } from '@/features/admin-overview/api/getTrends';
import { buildAttention } from '@/features/admin-overview/lib/attention';
import {
  FEATURE_EVENT_NAMES,
  FEATURE_SHARE_LOCATIONS,
} from '@/features/admin-overview/lib/featureUsage';
import { sumPoints } from '@/features/admin-overview/lib/trend';
import { peakHour } from '@/features/admin-overview/lib/visitHours';
import { AttentionList } from '@/features/admin-overview/ui/AttentionList';
import { FeatureUsageCards } from '@/features/admin-overview/ui/FeatureUsageCards';
import { FunnelPanel } from '@/features/admin-overview/ui/FunnelPanel';
import { OverviewCards } from '@/features/admin-overview/ui/OverviewCards';
import { RetentionPanel } from '@/features/admin-overview/ui/RetentionPanel';
import { TrendBars } from '@/features/admin-overview/ui/TrendBars';
import { getLatestRegressionCount } from '@/features/admin-quality/api/getLatestRegressionCount';

import { glanceRanges } from '@/widgets/admin/model/weekGlance';
import { PartialDayNotice } from '@/widgets/admin/ui/PartialDayNotice';
import { PeriodPicker } from '@/widgets/admin/ui/PeriodPicker';
import { WeekGlance } from '@/widgets/admin/ui/WeekGlance';

// 지표는 매번 새로 읽는다. 어드민은 방금 일어난 일을 보러 오는 화면이라
// 캐시된 숫자를 보여주면 "왜 안 늘지"로 시간을 쓴다.
export const dynamic = 'force-dynamic';

/**
 * 여러 feature(신고·품질·AI 비용)를 한 화면에 모으는 일은 page(app 계층)가 한다.
 * FSD 에서 feature 끼리는 서로 import 하지 않는다 — 조합은 위 계층의 몫이다.
 */
/**
 * AI 예산 사용률(%) — '오늘 볼 것'과 '이번 주 한눈에'가 같은 값을 쓴다.
 * 예산 경고는 AI 비용 화면과 같은 기준 — 실제 청구(로컬·테스트 포함)와 앱 기록 중 큰 쪽.
 * 실패하면 null(홈 전체가 죽지 않게).
 */
const loadAiBudgetPercent = async (): Promise<number | null> => {
  const [cost, actualCost] = await Promise.all([
    getCostSummary().catch((e: unknown) => {
      console.error('[admin] 홈 AI 비용 조회 실패:', e);
      return null;
    }),
    getAiCosts(),
  ]);
  if (!cost) return null;
  return computeBudgetUsage(
    budgetBasisCents(
      cost.monthTotalCents,
      actualCost.ok ? actualCost.costs.totalCents : null
    ),
    { usdToKrw: USD_TO_KRW, budgetKrw: MONTHLY_BUDGET_KRW }
  ).percent;
};

type SharedProps = {
  overview: Promise<AdminOverview>;
  aiBudgetPercent: Promise<number | null>;
};

const AttentionSection = async ({ overview, aiBudgetPercent }: SharedProps) => {
  const [o, regressions, aiPercent] = await Promise.all([
    overview,
    getLatestRegressionCount(),
    aiBudgetPercent,
  ]);
  return (
    <AttentionList
      items={buildAttention({
        pendingReports: o.pendingReports,
        qualityRegressions: regressions,
        aiBudgetPercent: aiPercent,
      })}
    />
  );
};

const OverviewSection = async ({ overview }: Pick<SharedProps, 'overview'>) => (
  <OverviewCards overview={await overview} />
);

type RangeProps = { range: DateRange };

const TrendSection = async ({ range }: RangeProps) => {
  // 운영 기록은 세로선으로만 — 입력·목록은 유입분석에 한 곳만 둔다(같은 칸이 두 화면에 있으면 헷갈린다)
  const [trends, notes] = await Promise.all([
    getTrends(range),
    getAdminEvents(range),
  ]);
  const markers = (notes ?? []).map((e) => ({
    label: shortDate(e.date),
    title: e.title,
  }));
  if (!trends) {
    // null = 조회 실패. "그 기간 동안 0건"으로 보이면 안 된다
    return (
      <p className='rounded-lg border border-line p-4 text-sm text-text-subtle'>
        추이를 불러오지 못했습니다. (데이터가 없는 것과는 다른 상태입니다 — 서버
        로그를 확인하세요.)
      </p>
    );
  }
  const avgVisitors = sumPoints(trends.visitors) / trends.visitors.length;
  // 앞 같은 길이 기간 대비 — 길이가 같아 합계 비교가 곧 평균 비교다.
  // 오늘(집계 중)은 빼고 끝난 날끼리 견준다(getTrends 의 comparison). 오늘 하루만이면 숨긴다
  const cmp = trends.comparison;
  const vs = (key: 'visitors' | 'signups' | 'books'): string => {
    if (!cmp) return '';
    const r = changeRate(cmp.current[key], cmp.previous[key]);
    if (r === null) return '';
    const p = Math.round(r * 100);
    return ` · 앞 기간 ${p > 0 ? '+' : p < 0 ? '−' : '±'}${Math.abs(p)}%`;
  };
  return (
    <section id='trend' className='scroll-mt-4'>
      <h2 className='mb-3 text-sm font-medium'>
        추이{' '}
        <span className='font-normal text-text-subtle'>
          ({range.label} · {range.from} ~ {range.to})
        </span>
      </h2>
      {range.includesToday && (
        <div className='mb-3'>
          <PartialDayNotice />
        </div>
      )}
      <div className='grid gap-3 lg:grid-cols-3'>
        <TrendBars
          title='DAU (로그인 회원)'
          markers={markers}
          unit='명'
          points={trends.visitors}
          summary={`하루 평균 ${avgVisitors.toFixed(1)}명${vs('visitors')} · 운영자 제외`}
        />
        <TrendBars
          title='가입'
          markers={markers}
          unit='명'
          points={trends.signups}
          summary={`합계 ${sumPoints(trends.signups)}명${vs('signups')} · 운영자 제외`}
        />
        <TrendBars
          title='책 등록'
          markers={markers}
          unit='권'
          points={trends.books}
          summary={`합계 ${sumPoints(trends.books)}권${vs('books')} · 운영자 제외`}
        />
      </div>
    </section>
  );
};

const RetentionSection = async ({ range }: RangeProps) => {
  const data = await getRetention(range);
  if (!data) {
    return (
      <p className='rounded-lg border border-line p-4 text-sm text-text-subtle'>
        재방문 지표를 불러오지 못했습니다. (재방문 0% 와는 다른 상태입니다 —
        서버 로그를 확인하세요.)
      </p>
    );
  }
  const peak = peakHour(data.hours);
  return (
    <div className='space-y-3'>
      <RetentionPanel retention={data.retention} periodLabel={range.label} />
      {/* 푸시·알림 발송 시각을 정할 근거 — D-1 이 first_visit_at 을 남긴 이유 */}
      <TrendBars
        title='그날 첫 방문 시각 (KST)'
        unit='명'
        points={data.hours}
        summary={
          peak === null
            ? '방문 없음'
            : `가장 많은 시각 ${peak}시 · 알림 발송 시각 근거`
        }
      />
    </div>
  );
};

/** 새 기능 카드 — DB 숫자와 GA 깔때기를 나란히. GA 가 실패해도 DB 숫자는 보인다 */
const FeatureUsageSection = async ({ range }: RangeProps) => {
  const [usage, ga] = await Promise.all([
    getFeatureUsage(range),
    getGaEventTotals(range, FEATURE_EVENT_NAMES, {
      event: 'share_click',
      locations: FEATURE_SHARE_LOCATIONS,
    }),
  ]);
  return <FeatureUsageCards usage={usage} ga={ga} periodLabel={range.label} />;
};

const FunnelSection = async ({ range }: RangeProps) => {
  const funnel = await getFunnel(range);
  if (!funnel) {
    return (
      <p className='rounded-lg border border-line p-4 text-sm text-text-subtle'>
        가입 퍼널을 불러오지 못했습니다. (전환 0% 와는 다른 상태입니다 — 서버
        로그를 확인하세요.)
      </p>
    );
  }
  return (
    <div id='funnel' className='space-y-2 scroll-mt-4'>
      <FunnelPanel funnel={funnel} periodLabel={range.label} />
      <Link
        href={`/admin/analytics?${toRangeQuery(range)}#signup-entry`}
        className='inline-flex min-h-9 items-center text-sm font-medium text-text-strong underline underline-offset-4'
      >
        가입자가 처음 들어온 페이지 보기
      </Link>
    </div>
  );
};

type SkeletonProps = { height: string };

const Skeleton = ({ height }: SkeletonProps) => (
  <div
    className={`${height} animate-pulse rounded-lg border border-line bg-sunken`}
  />
);

const FailNotice = () => (
  <p className='rounded-lg border border-line p-4 text-sm text-text-subtle'>
    지표를 불러오지 못했습니다.
  </p>
);

type AdminHomePageProps = { searchParams: Promise<RangeSearchParams> };

export default async function AdminHomePage({
  searchParams,
}: AdminHomePageProps) {
  const now = new Date();
  const range = parseDateRange(await searchParams, now);
  // 기간을 바꾸면 이전 기간 숫자가 남아 있지 않게 스켈레톤부터 다시 보인다
  const rangeKey = toRangeQuery(range);

  // 같은 조회를 두 칸이 쓰면 Promise 를 한 번 만들어 나눠 준다(요청 안 중복 호출 방지)
  const overview = getOverview();
  const aiBudgetPercent = loadAiBudgetPercent();
  // 처리 안 된 거부가 로그를 어지럽히지 않게 — 실제 처리는 각 칸의 ErrorBoundary 가 한다
  overview.catch(() => {});
  aiBudgetPercent.catch(() => {});

  // 구역마다 따로 실패한다 — 추이 조회가 죽어도 "오늘 볼 것"은 보여야 한다.
  // 위쪽(오늘 볼 것 → 이번 주 한눈에 → 어제·누적)은 매일 아침 보는 고정 숫자라 기간 선택과 무관하고,
  // 기간은 아래 구역만 바꾼다. 순서는 "괜찮은가? → 무엇이 달라졌나 → 왜" 로 내려간다.
  return (
    <div className='space-y-8'>
      <ErrorBoundary fallback={<FailNotice />}>
        <Suspense fallback={<Skeleton height='h-16' />}>
          <AttentionSection
            overview={overview}
            aiBudgetPercent={aiBudgetPercent}
          />
        </Suspense>
      </ErrorBoundary>

      {/* 칸마다 Suspense·ErrorBoundary 를 따로 둔다 — 안쪽에서 처리 */}
      <WeekGlance
        ranges={glanceRanges(now)}
        now={now}
        overview={overview}
        aiBudgetPercent={aiBudgetPercent}
      />

      <ErrorBoundary fallback={<FailNotice />}>
        <Suspense fallback={<Skeleton height='h-48' />}>
          <OverviewSection overview={overview} />
        </Suspense>
      </ErrorBoundary>

      <div className='space-y-6 border-t border-line pt-6'>
        <PeriodPicker basePath='/admin' range={range} maxDate={kstToday(now)} />
        <Link
          href={`/admin/analytics?${toRangeQuery(range)}#visitor-trend`}
          className='inline-flex min-h-9 items-center text-sm font-medium underline underline-offset-4'
        >
          같은 기간 방문자 추이 보기
        </Link>

        <ErrorBoundary fallback={<FailNotice />}>
          <Suspense key={rangeKey} fallback={<Skeleton height='h-40' />}>
            <TrendSection range={range} />
          </Suspense>
        </ErrorBoundary>

        {/* 가입 퍼널은 추이 바로 아래 — "가입이 늘었나" 다음 질문이 "가입한 사람이 책을 넣었나" */}
        <ErrorBoundary fallback={<FailNotice />}>
          <Suspense key={rangeKey} fallback={<Skeleton height='h-40' />}>
            <FunnelSection range={range} />
          </Suspense>
        </ErrorBoundary>

        <ErrorBoundary fallback={<FailNotice />}>
          <Suspense key={rangeKey} fallback={<Skeleton height='h-56' />}>
            <FeatureUsageSection range={range} />
          </Suspense>
        </ErrorBoundary>

        <ErrorBoundary fallback={<FailNotice />}>
          <Suspense key={rangeKey} fallback={<Skeleton height='h-56' />}>
            <RetentionSection range={range} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  );
}
