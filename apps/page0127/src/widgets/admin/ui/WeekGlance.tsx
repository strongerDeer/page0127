import { type ReactNode, Suspense } from 'react';

import Link from 'next/link';

import { ErrorBoundary } from '@repo/ui';

import { getGaHumanUsersCompare } from '@/features/admin-analytics/api/getGaHumanUsersCompare';
import { getClarityDays } from '@/features/admin-analytics/api/getMetricSnapshots';
import { getSearchClicksCompare } from '@/features/admin-analytics/api/getSearchTrend';
import { sumClaritySessions } from '@/features/admin-analytics/lib/clarity';
import { getSentryIssues } from '@/features/admin-errors/api/getSentryIssues';
import { getFunnel } from '@/features/admin-overview/api/getFunnel';
import { getTrends } from '@/features/admin-overview/api/getTrends';
import { getLatestRegressionCount } from '@/features/admin-quality/api/getLatestRegressionCount';

import {
  type GlanceDelta,
  glanceDelta,
  type GlanceRanges,
  glanceRateDelta,
} from '../model/weekGlance';

import type { AdminOverview } from '@/features/admin-overview/api/getOverview';

/**
 * 어드민 홈 맨 위 '이번 주 한눈에' — 매일 아침 "괜찮은가?"를 한 줄로 답한다.
 *
 * 칸마다 출처가 다르다(DB·GA·Search Console·Clarity 스냅샷·Sentry·품질·AI 비용).
 * 그래서 **칸마다 ErrorBoundary + Suspense 를 따로** 둔다 — Search Console 이 느리거나 죽어도
 * 나머지 칸은 먼저 그려지고 그대로 남는다(스트리밍 + 장애 격리).
 * 누르면 그 숫자를 자세히 보는 화면으로 간다.
 */

type TileProps = {
  label: string;
  value: string | null;
  delta?: GlanceDelta | null;
  hint?: string;
  href: string;
};

const DELTA_CLS: Record<GlanceDelta['direction'], string> = {
  // 오르면 민트, 내리면 퍼플 — 빨강은 '경고'처럼 읽혀서 쓰지 않는다(OverviewCards 와 같은 규칙)
  up: 'text-[#0f9e74] dark:text-[#34d399]',
  down: 'text-[#6a49ee] dark:text-[#a993f7]',
  flat: 'text-text-subtle',
};

const Tile = ({ label, value, delta, hint, href }: TileProps) => (
  <Link
    href={href}
    className='block h-full rounded-lg border border-line p-3 transition-colors hover:bg-accent'
  >
    <p className='truncate text-xs text-text-subtle'>{label}</p>
    <p className='mt-1 flex items-baseline gap-1.5 text-xl font-bold tabular-nums text-text-strong'>
      {value ?? '—'}
      {value !== null && delta && (
        <span
          className={`text-xs font-medium ${DELTA_CLS[delta.direction]}`}
          title='지난 7일 대비'
        >
          {delta.text}
        </span>
      )}
    </p>
    {hint && (
      <p className='mt-0.5 truncate text-[11px] text-text-subtle'>{hint}</p>
    )}
  </Link>
);

const TileSkeleton = () => (
  <div className='h-[84px] animate-pulse rounded-lg border border-line bg-sunken' />
);

/** 한 칸을 Suspense·ErrorBoundary 로 감싼다. 실패하면 그 칸만 '불러오지 못함' */
const Slot = ({
  label,
  href,
  children,
}: {
  label: string;
  href: string;
  children: ReactNode;
}) => (
  <li>
    <ErrorBoundary
      fallback={
        <Tile label={label} value={null} hint='불러오지 못함' href={href} />
      }
    >
      <Suspense fallback={<TileSkeleton />}>{children}</Suspense>
    </ErrorBoundary>
  </li>
);

const int = (n: number) => n.toLocaleString('ko-KR');
const pct = (r: number | null) =>
  r === null ? null : `${Math.round(r * 100)}%`;

// ── 칸들 ──────────────────────────────────────────────

const WauTile = async ({ overview }: { overview: Promise<AdminOverview> }) => {
  const a = (await overview).activity;
  return (
    <Tile
      label='WAU (로그인 회원)'
      value={a ? int(a.wau) : null}
      delta={a ? glanceDelta(a.wau, a.prevWau) : null}
      hint='7일 순 방문 회원 · 운영자 제외'
      href='/admin#trend'
    />
  );
};

const SignupTile = async ({ ranges }: { ranges: GlanceRanges }) => {
  const t = await getTrends(ranges.current);
  const c = t?.comparison;
  return (
    <Tile
      label='새 가입'
      value={c ? `${int(c.current.signups)}명` : null}
      delta={c ? glanceDelta(c.current.signups, c.previous.signups) : null}
      hint={c ? `책 등록 ${int(c.current.books)}권` : '불러오지 못함'}
      href='/admin/members'
    />
  );
};

const FirstBookTile = async ({ ranges }: { ranges: GlanceRanges }) => {
  const [cur, prev] = await Promise.all([
    getFunnel(ranges.current),
    getFunnel(ranges.previous),
  ]);
  const rate = (f: typeof cur) =>
    f?.steps.find((s) => s.key === 'firstBook')?.ofSignups ?? null;
  const signups = cur?.steps.find((s) => s.key === 'signup')?.users ?? 0;
  return (
    <Tile
      label='첫 책 비율'
      value={cur ? (pct(rate(cur)) ?? '가입 0') : null}
      delta={glanceRateDelta(rate(cur), rate(prev))}
      hint={cur ? `이번 주 가입 ${signups}명 중` : '불러오지 못함'}
      href='/admin#funnel'
    />
  );
};

const GaTile = async ({ ranges }: { ranges: GlanceRanges }) => {
  const r = await getGaHumanUsersCompare(ranges.current, ranges.previous);
  return (
    <Tile
      label='사람 방문자 (GA)'
      value={r.status === 'ok' ? `${int(r.current)}명` : null}
      delta={r.status === 'ok' ? glanceDelta(r.current, r.previous) : null}
      hint={
        r.status === 'ok' ? '한국 접속 · 가입 안 한 사람 포함' : 'GA 연결 확인'
      }
      href='/admin/analytics'
    />
  );
};

const SearchTile = async ({
  ranges,
  blog,
}: {
  ranges: GlanceRanges;
  blog?: boolean;
}) => {
  const r = await getSearchClicksCompare(
    ranges.searchCurrent,
    ranges.searchPrevious,
    blog ? '/blog/' : undefined
  );
  return (
    <Tile
      label={blog ? '블로그 검색 클릭' : '구글 검색 클릭'}
      value={r.status === 'ok' ? int(r.current) : null}
      delta={r.status === 'ok' ? glanceDelta(r.current, r.previous) : null}
      hint={
        r.status === 'ok'
          ? `${ranges.searchCurrent.label} (검색은 3일 늦음)`
          : 'Search Console 연결 확인'
      }
      href={blog ? '/admin/stories' : '/admin/analytics#search'}
    />
  );
};

const ClarityTile = async ({ ranges }: { ranges: GlanceRanges }) => {
  const days = await getClarityDays({
    from: ranges.previous.from,
    to: ranges.current.to,
  });
  if (!days) {
    return (
      <Tile
        label='Clarity 세션'
        value={null}
        hint='불러오지 못함'
        href='/admin/analytics#clarity'
      />
    );
  }
  const inRange = (from: string, to: string) =>
    days.filter((d) => d.date >= from && d.date <= to);
  const cur = inRange(ranges.current.from, ranges.current.to);
  const prev = inRange(ranges.previous.from, ranges.previous.to);
  const curSum = sumClaritySessions(cur.map((d) => d.payload));
  const prevSum = sumClaritySessions(prev.map((d) => d.payload));
  return (
    <Tile
      label='Clarity 세션'
      value={cur.length === 0 ? null : int(curSum)}
      // 앞 주가 다 모이기 전(크론 시작 직후)엔 비교가 불공정하다 — 7일 다 찼을 때만
      delta={prev.length === 7 ? glanceDelta(curSum, prevSum) : null}
      hint={
        cur.length === 0
          ? '모으는 중 (매일 0시 20분)'
          : cur.length < 7
            ? `${cur.length}일치 모임`
            : '녹화된 방문 수'
      }
      href='/admin/analytics#clarity'
    />
  );
};

const ErrorTile = async ({ now }: { now: Date }) => {
  const r = await getSentryIssues(now);
  if (!r.ok) {
    return (
      <Tile
        label='에러 (Sentry)'
        value={null}
        hint='Sentry 연결 확인'
        href='/admin/errors'
      />
    );
  }
  const weekAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const urgent = r.issues.filter((i) => i.grade === 'urgent').length;
  const fresh = r.issues.filter(
    (i) => new Date(i.firstSeen).getTime() >= weekAgo && i.grade !== 'noise'
  ).length;
  return (
    <Tile
      label='에러 (Sentry)'
      value={`${urgent}건`}
      hint={`급함 기준 · 이번 주 새로 ${fresh}건`}
      href='/admin/errors'
    />
  );
};

const QualityTile = async () => {
  const n = await getLatestRegressionCount();
  return (
    <Tile
      label='품질 회귀'
      value={n === null ? null : `${n}건`}
      hint={n === null ? '측정 기록 없음' : '가장 최근 측정'}
      href='/admin/quality'
    />
  );
};

const AiBudgetTile = async ({
  percent,
}: {
  percent: Promise<number | null>;
}) => {
  const p = await percent;
  return (
    <Tile
      label='AI 예산'
      value={p === null ? null : `${Math.round(p)}%`}
      hint='이번 달 사용'
      href='/admin/costs'
    />
  );
};

// ── 묶음 ──────────────────────────────────────────────

type WeekGlanceProps = {
  ranges: GlanceRanges;
  now: Date;
  /** 홈의 '어제·누적'과 같은 조회를 한 번만 하려고 Promise 를 나눠 받는다 */
  overview: Promise<AdminOverview>;
  aiBudgetPercent: Promise<number | null>;
};

export const WeekGlance = ({
  ranges,
  now,
  overview,
  aiBudgetPercent,
}: WeekGlanceProps) => (
  <section aria-labelledby='week-glance'>
    <h2 id='week-glance' className='mb-3 text-sm font-medium'>
      이번 주 한눈에{' '}
      <span className='font-normal text-text-subtle'>
        ({ranges.current.label} · 지난 7일 대비)
      </span>
    </h2>
    <ul className='grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5'>
      <Slot label='WAU (로그인 회원)' href='/admin#trend'>
        <WauTile overview={overview} />
      </Slot>
      <Slot label='새 가입' href='/admin/members'>
        <SignupTile ranges={ranges} />
      </Slot>
      <Slot label='첫 책 비율' href='/admin#funnel'>
        <FirstBookTile ranges={ranges} />
      </Slot>
      <Slot label='사람 방문자 (GA)' href='/admin/analytics'>
        <GaTile ranges={ranges} />
      </Slot>
      <Slot label='구글 검색 클릭' href='/admin/analytics#search'>
        <SearchTile ranges={ranges} />
      </Slot>
      <Slot label='블로그 검색 클릭' href='/admin/stories'>
        <SearchTile ranges={ranges} blog />
      </Slot>
      <Slot label='Clarity 세션' href='/admin/analytics#clarity'>
        <ClarityTile ranges={ranges} />
      </Slot>
      <Slot label='에러 (Sentry)' href='/admin/errors'>
        <ErrorTile now={now} />
      </Slot>
      <Slot label='품질 회귀' href='/admin/quality'>
        <QualityTile />
      </Slot>
      <Slot label='AI 예산' href='/admin/costs'>
        <AiBudgetTile percent={aiBudgetPercent} />
      </Slot>
    </ul>
  </section>
);
