import {
  AppWindow,
  Bot,
  CircleDot,
  Compass,
  Flame,
  Globe,
  Grid2X2,
  Laptop,
  Link2,
  Monitor,
  Repeat2,
  ScreenShare,
  Smartphone,
  Tablet,
  UserRound,
  UsersRound,
} from 'lucide-react';

import {
  comparableRange,
  type DateRange,
  shortDate,
} from '@/shared/lib/admin/dateRange';
import { adminPagePath } from '@/shared/lib/admin/pageReference';
import { DonutShare } from '@/shared/ui/AdminDonutShare';

import {
  formatMetric,
  type ReportKey,
  REPORTS,
  type ReportTable,
} from '../lib/ga4Reports';
import {
  buildInsights,
  fillDaily,
  isDatacenterCity,
  type Reports,
  weekdayAverages,
  weekdayDailyReportRange,
  weekOverWeek,
} from '../lib/insights';
import { AnalyticsDisclosure } from './AnalyticsDisclosure';
import { DailyUsersChart } from './DailyUsersChart';
import { InsightList } from './InsightList';
import { ReportTableCard } from './ReportTableCard';
import { type ShareBarItem, ShareBars } from './ShareBars';
import { VisitChannelTable } from './VisitChannelTable';
import { WeekdayVisitorsPlot } from './WeekdayVisitorsPlot';

import type { AdminEvent } from '@/features/admin-events/api/getAdminEvents';
import type { ReactNode } from 'react';

type GaInsightsViewProps = {
  reports: Reports;
  range: DateRange;
  pageTitles?: ReadonlyMap<string, string>;
};

const defOf = (key: ReportKey) => {
  const def = REPORTS.find((r) => r.key === key);
  if (!def) throw new Error(`정의되지 않은 GA 보고서: ${key}`);
  return def;
};

/** 첫 측정항목을 막대 값으로 쓰는 기본 변환 */
const toBars = (t: ReportTable): ShareBarItem[] =>
  t.rows.map((r) => ({
    key: r.raw.join('|'),
    label: r.labels.join(' · '),
    value: r.values[0],
  }));

/** 방문·전환 개요에서 확인한 변화를 출처, 페이지, 기기별로 살펴본다. */
export const GaInsightsView = ({
  reports,
  range,
  pageTitles,
}: GaInsightsViewProps) => {
  // 추이·증감 해석은 "사람 추정(한국)" 선으로 한다 — 전체 선은 봇이 하루 수십 명씩 끼어 출렁인다
  const humanDaily = fillDaily(reports.humanDaily, range);
  // 증감 해석에는 선택 기간에서 집계가 끝난 날만 쓴다
  const completeDaily = range.includesToday
    ? humanDaily.slice(0, -1)
    : humanDaily;
  const weekdayRange = comparableRange(weekdayDailyReportRange(range));
  const weekdays = weekdayRange
    ? weekdayAverages(fillDaily(reports.humanDaily, weekdayRange))
    : [];
  const insights = buildInsights(reports, completeDaily, range.label);
  const warnings = insights.filter(({ tone }) => tone === 'warn');
  const context = insights.filter(({ tone }) => tone !== 'warn');
  const page = (path: string) => ({
    path,
    title: pageTitles?.get(adminPagePath(path) ?? ''),
  });

  return (
    <>
      {warnings.length > 0 && (
        <InsightList
          title='확인할 변화'
          insights={warnings}
          pageTitles={pageTitles}
        />
      )}
      <div className='grid grid-cols-1 gap-3 md:grid-cols-[minmax(9.5rem,1fr)_minmax(0,3fr)]'>
        <VisitorMix table={reports.newVsReturning} />
        <VisitChannelTable
          table={reports.channel}
          totalSessions={reports.summary.rows[0]?.values[1]}
        />
      </div>
      <AnalyticsDisclosure title='페이지 조회·이탈' icon={<Link2 />}>
        <Section title='어디서 머물고, 어디서 떠나나?'>
          <ShareBars
            title='많이 본 페이지'
            caption='페이지뷰 기준'
            items={toBars(reports.pages).map((item) => ({
              ...item,
              page: page(item.key),
            }))}
            wrapLabels
          />
          <ShareBars
            title='첫 페이지별 이탈률'
            wrapLabels
            caption='그 페이지로 들어와 아무것도 안 하고 떠난 비율. 막대가 길수록 손볼 곳'
            items={reports.landingBounce.rows.map((r) => ({
              key: r.raw[0],
              label: r.labels[0],
              page: page(r.raw[0]),
              value: r.values[1],
              display: `${formatMetric(r.values[1], 'percent')} · ${r.values[0]}세션`,
              // 4세션 중 4명이 떠나도 100% 다 — 해석 규칙과 같은 10세션 기준으로 경고한다
              badge: r.values[0] < 10 ? '표본 적음' : undefined,
            }))}
          />
        </Section>
        {context.length > 0 && (
          <InsightList title='지표 해석 참고' insights={context} />
        )}
      </AnalyticsDisclosure>

      <AnalyticsDisclosure title='기기·지역' icon={<Monitor />}>
        <Section title='어디서 접속하나?'>
          <ShareBars
            title='국가'
            caption='IP 주소로 추정한 위치'
            items={toBars(reports.country)}
          />
          <ShareBars
            title='도시'
            wrapLabels
            caption='데이터센터 표시는 사람이 아니라 서버(봇·측정 도구)일 가능성이 큰 곳'
            items={reports.city.rows.map((r) => ({
              key: r.raw.join('|'),
              label: r.labels.join(' · '),
              value: r.values[0],
              badge: isDatacenterCity(r.raw[0]) ? '데이터센터 추정' : undefined,
            }))}
          />
        </Section>
        <Section title='어떤 환경에서 보나?'>
          <DonutShare
            title='기기'
            items={toBars(reports.device)}
            centerLabel='세션'
          />
          <WeekdayVisitorsPlot weekdays={weekdays} range={weekdayRange} />
        </Section>

        <Section title='접속 환경'>
          <ReportTableCard
            def={defOf('browser')}
            table={reports.browser}
            icon={Globe}
            renderLabel={(row) => (
              <EnvironmentLabel name={row.labels[0]} kind='browser' />
            )}
          />
          <ReportTableCard
            def={defOf('os')}
            table={reports.os}
            icon={ScreenShare}
            renderLabel={(row) => (
              <EnvironmentLabel name={row.labels[0]} kind='os' />
            )}
          />
          <ReportTableCard
            def={defOf('resolution')}
            table={reports.resolution}
            icon={Monitor}
            renderLabel={(row) => (
              <ResolutionLabel
                resolution={row.labels[0]}
                device={row.raw[1]}
                category={row.labels[1]}
              />
            )}
          />
          <AppUsageCard table={reports.appUsage} />
        </Section>
        {(reports.gender.rows.length > 0 || reports.age.rows.length > 0) && (
          <Section title='인구통계'>
            <ReportTableCard
              def={defOf('gender')}
              table={reports.gender}
              icon={UsersRound}
            />
            <ReportTableCard
              def={defOf('age')}
              table={reports.age}
              icon={UserRound}
            />
          </Section>
        )}
      </AnalyticsDisclosure>
      <a
        href='https://analytics.google.com/'
        target='_blank'
        rel='noopener noreferrer'
        className='text-xs text-text-subtle underline underline-offset-2'
      >
        GA 콘솔에서 더 보기
      </a>
    </>
  );
};

export const GaTrafficTrend = ({
  reports,
  range,
  events = [],
}: {
  reports: Pick<Reports, 'daily' | 'humanDaily'>;
  range: DateRange;
  events?: AdminEvent[];
}) => {
  const human = fillDaily(reports.humanDaily, range);
  const all = fillDaily(reports.daily, range);
  const points = human.map((point, index) => ({
    ...point,
    all: all[index]?.users ?? 0,
  }));
  return (
    <DailyUsersChart
      points={points}
      weekOverWeek={weekOverWeek(
        range.includesToday ? human.slice(0, -1) : human
      )}
      markers={events.map((event) => ({
        label: shortDate(event.date),
        title: event.title,
      }))}
    />
  );
};

const VisitorMix = ({ table }: { table: ReportTable }) => (
  <div className='rounded-lg border border-line p-4'>
    <h3 className='text-sm font-semibold'>방문자 유형</h3>
    {table.rows.length > 0 ? (
      <>
        <dl className='mt-3 grid grid-cols-1 gap-2'>
          {[
            { type: 'new', label: '처음 온 사람', icon: UserRound },
            { type: 'returning', label: '다시 온 사람', icon: Repeat2 },
          ].map(({ type, label, icon: Icon }) => (
            <div key={type} className='rounded-md bg-primary/5 p-2.5'>
              <dt className='flex items-center gap-1.5 text-xs text-text-subtle'>
                <Icon aria-hidden className='size-3.5 shrink-0' />
                {label}
              </dt>
              <dd className='mt-1 text-lg font-semibold tabular-nums'>
                {formatMetric(
                  table.rows.find((r) => r.raw[0] === type)?.values[0] ?? 0,
                  'int'
                )}
                명
              </dd>
            </div>
          ))}
        </dl>
        <p className='mt-2 text-xs text-text-subtle'>
          국내 방문 기준 · 같은 사람이 두 유형에 포함될 수 있어요.
        </p>
      </>
    ) : (
      <p className='mt-2 text-xs text-text-subtle'>
        이 기간의 방문자 유형 기록이 없어요.
      </p>
    )}
  </div>
);

const ENVIRONMENT_MARKS = {
  browser: {
    chrome: {
      icon: CircleDot,
      color: 'text-emerald-700 dark:text-emerald-300',
    },
    safari: { icon: Compass, color: 'text-sky-700 dark:text-sky-300' },
    'android webview': {
      icon: AppWindow,
      color: 'text-emerald-700 dark:text-emerald-300',
    },
    edge: { icon: Globe, color: 'text-teal-700 dark:text-teal-300' },
    'samsung internet': {
      icon: Globe,
      color: 'text-violet-700 dark:text-violet-300',
    },
    firefox: { icon: Flame, color: 'text-orange-700 dark:text-orange-300' },
  },
  os: {
    windows: { icon: Grid2X2, color: 'text-sky-700 dark:text-sky-300' },
    android: { icon: Bot, color: 'text-emerald-700 dark:text-emerald-300' },
    macintosh: { icon: Laptop, color: 'text-text-strong' },
    macos: { icon: Laptop, color: 'text-text-strong' },
    ios: { icon: Smartphone, color: 'text-text-strong' },
    linux: { icon: Monitor, color: 'text-amber-700 dark:text-amber-300' },
  },
} satisfies Record<
  'browser' | 'os',
  Record<string, { icon: typeof Globe; color: string }>
>;

const EnvironmentLabel = ({
  name,
  kind,
}: {
  name: string;
  kind: 'browser' | 'os';
}) => {
  const marks: Readonly<
    Partial<Record<string, { icon: typeof Globe; color: string }>>
  > = ENVIRONMENT_MARKS[kind];
  const key = name.toLowerCase();
  const mark = Object.hasOwn(marks, key) ? marks[key] : undefined;
  const Icon = mark?.icon ?? (kind === 'browser' ? Globe : Monitor);

  return (
    <span className='flex min-w-0 items-center gap-2'>
      <span
        className={`grid size-6 shrink-0 place-items-center rounded-md bg-muted ${mark?.color ?? 'text-text-subtle'}`}
      >
        <Icon aria-hidden className='size-3.5' />
      </span>
      <span className='wrap-anywhere'>{name}</span>
    </span>
  );
};

const RESOLUTION_DEVICES = {
  desktop: {
    icon: Monitor,
    style: 'bg-blue-100 text-blue-900 dark:bg-blue-900/40 dark:text-blue-100',
  },
  mobile: {
    icon: Smartphone,
    style:
      'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100',
  },
  tablet: {
    icon: Tablet,
    style:
      'bg-violet-100 text-violet-900 dark:bg-violet-900/40 dark:text-violet-100',
  },
} as const;

const ResolutionLabel = ({
  resolution,
  device,
  category,
}: {
  resolution: string;
  device?: string;
  category?: string;
}) => {
  const presentation =
    device && Object.hasOwn(RESOLUTION_DEVICES, device)
      ? RESOLUTION_DEVICES[device as keyof typeof RESOLUTION_DEVICES]
      : undefined;
  const Icon = presentation?.icon;
  return (
    <span className='flex flex-wrap items-center gap-x-2 gap-y-1'>
      <span
        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium ${presentation?.style ?? 'bg-muted text-text-subtle'}`}
      >
        {Icon && <Icon aria-hidden className='size-3.5' />}
        {category && device && device !== '(not set)'
          ? category
          : '기기 유형 미상'}
      </span>
      <span className='font-medium tabular-nums'>
        {resolution.replace(/x/gi, '×')}
      </span>
    </span>
  );
};

/** 이벤트 이름 → [횟수, 사용자]. 없으면 0 */
const eventValues = (t: ReportTable, name: string): [number, number] => {
  const row = t.rows.find((r) => r.raw[0] === name);
  return [row?.values[0] ?? 0, row?.values[1] ?? 0];
};

const AppUsageCard = ({ table }: { table: ReportTable }) => {
  const [opens, openUsers] = eventValues(table, 'app_open');
  const [installs] = eventValues(table, 'app_install');
  const tiles = [
    {
      label: '앱으로 연 사람',
      value: `${openUsers.toLocaleString('ko-KR')}명`,
      hint: `홈 화면 앱 실행 ${opens.toLocaleString('ko-KR')}회`,
    },
    {
      label: '새로 설치',
      value: `${installs.toLocaleString('ko-KR')}회`,
      hint: '안드로이드·PC 크롬 설치 기준. 아이폰은 앱 실행으로 집계돼요.',
    },
  ];
  return (
    <section className='rounded-lg border border-line p-4'>
      <h3 className='flex items-center gap-2 text-sm font-medium'>
        <AppWindow aria-hidden className='size-4 text-text-subtle' />홈 화면 앱
        이용
      </h3>
      <dl className='mt-1 divide-y divide-line'>
        {tiles.map((t) => (
          <div
            key={t.label}
            className='grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 py-2.5'
          >
            <dt className='text-xs font-medium'>{t.label}</dt>
            <dd className='text-base font-semibold tabular-nums'>{t.value}</dd>
            <dd className='col-span-2 text-xs text-text-subtle'>{t.hint}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

type SectionProps = { title: string; cols?: 1 | 2; children: ReactNode };

export const Section = ({ title, cols = 2, children }: SectionProps) => (
  <div>
    <h2 className='mb-2 text-sm font-medium'>{title}</h2>
    {/* grid-cols-1 = minmax(0,1fr): 열을 안 정하면 칸이 안의 넓은 표만큼 늘어나 폰 화면 밖으로 나간다(HJ 2026-11-29) */}
    <div
      className={
        cols === 2
          ? 'grid grid-cols-1 gap-3 sm:grid-cols-2'
          : 'grid grid-cols-1 gap-3'
      }
    >
      {children}
    </div>
  </div>
);
