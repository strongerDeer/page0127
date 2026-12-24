import {
  BookOpenText,
  CircleUserRound,
  Footprints,
  type LucideIcon,
  UsersRound,
} from 'lucide-react';

import { shortDate } from '@/shared/lib/admin/dateRange';

import type { VisitorSplit } from '../lib/visitorSplit';

type VisitorSplitCardsProps = {
  /** 기준일(KST, 어제) */
  date: string;
  /** 우리 DB 의 회원 DAU(운영자 제외). 조회 실패면 null */
  memberDau: number | null;
  /** GA 를 못 받았으면 null */
  split: VisitorSplit | null;
};

type CardProps = {
  label: string;
  icon: LucideIcon;
  value: number | null;
  /** 근사값이면 숫자 앞에 ≈ */
  approx?: boolean;
  hint: string;
};

const Card = ({ label, icon: Icon, value, approx, hint }: CardProps) => (
  <div className='rounded-lg border border-line p-4'>
    <p className='flex items-center gap-1.5 text-xs font-medium text-text-body'>
      <Icon
        aria-hidden
        className='size-4 shrink-0 text-neutral-500 dark:text-neutral-400'
      />
      {label}
    </p>
    <p className='mt-1 text-2xl font-bold tabular-nums text-text-strong'>
      {value === null ? (
        '—'
      ) : (
        <>
          {approx && (
            <span aria-label='약' className='mr-0.5'>
              ≈
            </span>
          )}
          {value.toLocaleString('ko-KR')}
        </>
      )}
    </p>
    <p className='mt-0.5 text-xs text-text-subtle'>{hint}</p>
  </div>
);

/**
 * 어제 방문자를 회원(우리 DB)·손님(GA)으로 나눠 본다 — 2026-12-24 HJ B안.
 * 위 '활성 회원' DAU 는 로그인 회원만이라, 블로그만 읽고 가는 손님은 여기서 본다.
 * 계산은 lib/visitorSplit.ts. 근사(≈)는 GA 에 visitor_type 이 아직 없을 때 'GA 전체 − 회원 DAU'.
 */
export const VisitorSplitCards = ({
  date,
  memberDau,
  split,
}: VisitorSplitCardsProps) => {
  const approx = split?.mode === 'approx';
  return (
    <section>
      <h2 className='mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold'>
        <Footprints
          aria-hidden
          className='size-4 text-neutral-500 dark:text-neutral-400'
        />
        어제 방문자 — 회원·손님
        <span className='text-xs font-normal text-text-subtle'>
          {`${shortDate(date)} 기준 · 회원은 DB, 손님은 GA(한국 접속)`}
        </span>
      </h2>
      <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <Card
          label='회원'
          icon={CircleUserRound}
          value={memberDau}
          hint='로그인하고 들어온 회원 = 위 DAU'
        />
        <Card
          label='손님'
          icon={UsersRound}
          value={split?.guest ?? null}
          approx={approx}
          hint={
            approx
              ? 'GA 전체 − 회원 DAU (근사)'
              : split && split.unknown > 0
                ? `로그인 안 한 브라우저 · 표시 붙기 전 ${split.unknown}명은 빠짐`
                : '로그인 안 한 브라우저'
          }
        />
        <Card
          label='블로그 본 손님'
          icon={BookOpenText}
          value={split?.blogGuest ?? null}
          hint={
            split
              ? `블로그를 본 사람 전체 ${split.blog.toLocaleString('ko-KR')}명`
              : '/blog 목록·글'
          }
        />
        <Card
          label='전체 방문자 (GA)'
          icon={Footprints}
          value={split?.total ?? null}
          hint='회원·손님 모두, 브라우저 기준'
        />
      </div>
      {split === null && (
        <p className='mt-2 text-xs text-text-subtle'>
          GA 를 불러오지 못했어요. 유입분석 화면에서 연결 상태를 확인해 주세요.
        </p>
      )}
      {approx && (
        <p className='mt-2 text-xs text-text-subtle'>
          GA 관리 › 맞춤 정의에 사용자 범위 측정기준 <code>visitor_type</code>{' '}
          을 등록하면, 등록한 다음 날부터 GA 가 회원·손님을 직접 나눠서 ≈ 가
          사라지고 블로그 본 손님도 보여요.
        </p>
      )}
    </section>
  );
};
