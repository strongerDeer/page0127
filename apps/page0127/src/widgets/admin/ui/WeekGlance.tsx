import { type ReactNode, Suspense } from 'react';

import Link from 'next/link';

import { ErrorBoundary } from '@repo/ui';
import {
  BookOpen,
  Bug,
  CalendarDays,
  Gauge,
  Receipt,
  UserRoundPlus,
  UsersRound,
} from 'lucide-react';

import { toRangeQuery } from '@/shared/lib/admin/dateRange';

import { getGaHumanUsersCompare } from '@/features/admin-analytics/api/getGaHumanUsersCompare';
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

/**
 * 어드민 홈 맨 위 '이번 주 한눈에' — 매일 아침 "괜찮은가?"를 한 줄로 답한다.
 *
 * 칸마다 출처가 다르다(DB·GA·Sentry·품질·AI 비용).
 * 그래서 **칸마다 ErrorBoundary + Suspense 를 따로** 둔다 — 외부 조회가 느리거나 실패해도
 * 나머지 칸은 먼저 그려지고 그대로 남는다(스트리밍 + 장애 격리).
 * 누르면 그 숫자를 자세히 보는 화면으로 간다.
 */

const TILE_ICONS = {
  '새 가입': UserRoundPlus,
  '첫 책 비율': BookOpen,
  '사람 방문자 (GA)': UsersRound,
  '에러 (Sentry)': Bug,
  '품질 회귀': Gauge,
  'AI 예산': Receipt,
};

type TileProps = {
  label: keyof typeof TILE_ICONS;
  value: string | null;
  delta?: GlanceDelta | null;
  hint?: string;
  href: string;
};

const DELTA_CLS: Record<GlanceDelta['direction'], string> = {
  up: 'text-emerald-700 dark:text-emerald-300',
  down: 'text-rose-700 dark:text-rose-300',
  flat: 'text-text-subtle',
};

const Tile = ({ label, value, delta, hint, href }: TileProps) => {
  const Icon = TILE_ICONS[label];
  return (
    <Link
      href={href}
      className='block h-full rounded-lg border border-line p-3 transition-colors hover:bg-muted'
    >
      <p className='flex items-center gap-1.5 text-xs font-medium text-text-body'>
        <Icon
          aria-hidden
          className='size-4 shrink-0 text-neutral-500 dark:text-neutral-400'
        />
        <span>{label}</span>
      </p>
      <p className='mt-1 flex flex-wrap items-baseline gap-x-1.5 text-xl font-bold tabular-nums text-text-strong'>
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
      {hint && <p className='mt-0.5 text-[11px] text-text-subtle'>{hint}</p>}
    </Link>
  );
};

const TileSkeleton = () => (
  <div className='h-[84px] animate-pulse rounded-lg border border-line bg-sunken' />
);

/** 한 칸을 Suspense·ErrorBoundary 로 감싼다. 실패하면 그 칸만 '불러오지 못함' */
const Slot = ({
  label,
  href,
  children,
}: {
  label: TileProps['label'];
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

const GaTile = async ({
  ranges,
  href,
}: {
  ranges: GlanceRanges;
  href: string;
}) => {
  const r = await getGaHumanUsersCompare(ranges.current, ranges.previous);
  return (
    <Tile
      label='사람 방문자 (GA)'
      value={r.status === 'ok' ? `${int(r.current)}명` : null}
      delta={r.status === 'ok' ? glanceDelta(r.current, r.previous) : null}
      hint={
        r.status === 'ok' ? '한국 접속 · 가입 안 한 사람 포함' : 'GA 연결 확인'
      }
      href={href}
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
  aiBudgetPercent: Promise<number | null>;
};

export const WeekGlance = ({
  ranges,
  now,
  aiBudgetPercent,
}: WeekGlanceProps) => {
  const visitorTrendHref = `/admin/analytics?${toRangeQuery(ranges.current)}#visitor-trend`;
  return (
    <section aria-labelledby='week-glance'>
      <h2
        id='week-glance'
        className='mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold'
      >
        <CalendarDays
          aria-hidden
          className='size-4 text-neutral-500 dark:text-neutral-400'
        />
        이번 주 한눈에
        <span className='text-xs font-normal text-text-subtle'>
          {ranges.current.label}
        </span>
      </h2>
      <ul className='grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6'>
        <Slot label='새 가입' href='/admin/members'>
          <SignupTile ranges={ranges} />
        </Slot>
        <Slot label='첫 책 비율' href='/admin#funnel'>
          <FirstBookTile ranges={ranges} />
        </Slot>
        <Slot label='사람 방문자 (GA)' href={visitorTrendHref}>
          <GaTile ranges={ranges} href={visitorTrendHref} />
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
};
