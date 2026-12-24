import {
  Activity,
  Bell,
  BookOpen,
  BookPlus,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CircleUserRound,
  type LucideIcon,
  Repeat2,
  UsersRound,
} from 'lucide-react';

import { shortDate } from '@/shared/lib/admin/dateRange';

import type { AdminOverview } from '@/features/admin-overview/api/getOverview';
import type { ReactNode } from 'react';

type OverviewCardsProps = {
  overview: AdminOverview;
  /** DAU·WAU·MAU 카드 맨 밑에 붙는 줄 — 어드민 홈은 GA 손님 줄(Suspense)을 넣는다. 데모는 비운다 */
  extras?: { dau?: ReactNode; wau?: ReactNode; mau?: ReactNode };
};

type MetricProps = {
  label: string;
  icon: LucideIcon;
  /** 숫자 또는 미리 다듬은 문자열('23%', '3 / 10명'). null 이면 조회 실패 */
  value: number | string | null;
  /** 값 아래 한 줄. 단위나 기준을 밝힌다 */
  hint?: string;
  /** 숫자 옆 ▲▼ — 지금 값 − 앞 값. 이름은 접근성 문구에 쓴다 (예: '그제') */
  delta?: { diff: number; against: string };
  /** hint 아래 덧붙일 줄 */
  extra?: ReactNode;
};

/** 변화 방향을 색과 기호로 보여 준다. */
const Delta = ({ diff, against }: { diff: number; against: string }) => {
  const up = diff > 0;
  const down = diff < 0;
  return (
    <span
      className={`ml-2 text-xs font-medium tabular-nums ${
        up
          ? 'text-emerald-700 dark:text-emerald-300'
          : down
            ? 'text-rose-700 dark:text-rose-300'
            : 'text-text-subtle'
      }`}
      title={`${against} 대비`}
    >
      <span aria-hidden>{up ? '▲' : down ? '▼' : '―'}</span>
      <span className='sr-only'>{`${against} 대비 ${up ? '증가' : down ? '감소' : '같음'}`}</span>{' '}
      {Math.abs(diff)}
    </span>
  );
};

const Metric = ({
  label,
  icon: Icon,
  value,
  hint,
  delta,
  extra,
}: MetricProps) => (
  <div className='rounded-lg border border-line p-4'>
    <p className='flex items-center gap-1.5 text-xs font-medium text-text-body'>
      <Icon
        aria-hidden
        className='size-4 shrink-0 text-neutral-500 dark:text-neutral-400'
      />
      {label}
    </p>
    {/* tabular-nums: 숫자가 바뀌어도 자리가 흔들리지 않는다 */}
    <p className='mt-1 flex items-baseline text-2xl font-bold tabular-nums text-text-strong'>
      {value === null
        ? '—'
        : typeof value === 'number'
          ? value.toLocaleString('ko-KR')
          : value}
      {value !== null && delta && <Delta {...delta} />}
    </p>
    {hint && <p className='mt-0.5 text-xs text-text-subtle'>{hint}</p>}
    {extra}
  </div>
);

/** 섹션 제목 옆에 "어디서 온 숫자인지"를 붙인다 — 유입분석(GA)의 '사용자'와 헷갈리지 않게 */
const SourceTag = ({ children }: { children: string }) => (
  <span className='text-xs font-normal text-text-subtle'>{children}</span>
);

const pct = (ratio: number | null): string | null =>
  ratio === null ? null : `${Math.round(ratio * 100)}%`;

/**
 * 어드민 홈 지표 — 읽고 지나가는 숫자.
 * 손이 필요한 것(미처리 신고 등)은 위쪽 AttentionList 가 따로 맡는다.
 *
 * 활성 회원과 누적 현황을 중심으로 보여 주고, 어제 집계는 참고 숫자로 더한다.
 */
export const OverviewCards = ({ overview, extras }: OverviewCardsProps) => {
  const { activity, memberStatus, members, books, completions } = overview;
  const idleRate =
    memberStatus && memberStatus.idleEligible > 0
      ? pct(memberStatus.idle / memberStatus.idleEligible)
      : null;

  return (
    <div className='space-y-6'>
      <section>
        <h2 className='mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold'>
          <Activity
            aria-hidden
            className='size-4 text-neutral-500 dark:text-neutral-400'
          />
          활성 회원
          <SourceTag>{`${shortDate(overview.yesterday)} 기준 · 운영자 제외`}</SourceTag>
        </h2>
        <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <Metric
            label='DAU (어제)'
            icon={CalendarDays}
            value={activity?.dau ?? null}
            hint={activity ? `오늘 ${activity.today}명 (진행 중)` : undefined}
            delta={
              activity
                ? { diff: activity.dau - activity.prevDau, against: '그제' }
                : undefined
            }
            extra={extras?.dau}
          />
          <Metric
            label='WAU (최근 7일)'
            icon={CalendarRange}
            value={activity?.wau ?? null}
            hint='7일 안에 하루라도 온 사람'
            extra={extras?.wau}
            delta={
              activity
                ? {
                    diff: activity.wau - activity.prevWau,
                    against: '그 전 7일',
                  }
                : undefined
            }
          />
          <Metric
            label='MAU (최근 30일)'
            icon={CalendarClock}
            value={activity?.mau ?? null}
            hint='30일 안에 하루라도 온 사람'
            extra={extras?.mau}
          />
          <Metric
            label='고착도'
            icon={Repeat2}
            value={pct(activity?.stickiness ?? null)}
            hint={
              activity?.stickiness != null
                ? `30일 중 평균 ${(activity.stickiness * 30).toFixed(1)}일 방문`
                : '평균 DAU ÷ MAU'
            }
          />
        </div>
      </section>

      <section>
        <h2 className='mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold'>
          <UsersRound
            aria-hidden
            className='size-4 text-neutral-500 dark:text-neutral-400'
          />
          회원 현황
          <SourceTag>운영자 제외</SourceTag>
        </h2>
        <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-5'>
          <Metric
            label='회원'
            icon={CircleUserRound}
            value={memberStatus?.members ?? null}
            hint={`어제 가입 ${members.yesterday}명`}
          />
          <Metric
            label='책을 넣은 회원'
            icon={BookOpen}
            value={
              memberStatus
                ? `${memberStatus.withBooks} / ${memberStatus.members}명`
                : null
            }
            hint='1권 이상 등록'
          />
          <Metric
            label='최근 3일 미방문'
            icon={CalendarClock}
            value={
              idleRate !== null && memberStatus
                ? `${memberStatus.idle.toLocaleString('ko-KR')}명`
                : null
            }
            hint={
              memberStatus
                ? idleRate === null
                  ? '집계 대상 회원 없음'
                  : `가입 3일이 지난 ${memberStatus.idleEligible.toLocaleString('ko-KR')}명 중 ${idleRate}`
                : undefined
            }
          />
          <Metric
            label='알림 켠 회원'
            icon={Bell}
            value={
              memberStatus
                ? `${memberStatus.withPush} / ${memberStatus.members}명`
                : null
            }
            hint='아이폰은 홈 화면에 설치해야 켤 수 있어요'
          />
          <Metric
            label='등록된 책'
            icon={BookPlus}
            value={books.total}
            hint={`어제 +${books.yesterday}권 · 완독 ${completions.yesterday}권`}
          />
        </div>
      </section>
    </div>
  );
};
