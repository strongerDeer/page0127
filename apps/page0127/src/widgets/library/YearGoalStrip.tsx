import { Button } from '@repo/ui';
import { ChevronRight } from 'lucide-react';

import { getReadingPace } from '@/entities/book';

import { getPaceMessage } from '@/features/stats/model/paceMessage';

type YearGoalStripProps = {
  /** 올해 — 전체 보기에서도 목표는 늘 '올해' 것이다 */
  year: number;
  /** 한국 시간 기준 오늘 'YYYY-MM-DD' */
  today: string;
  /** 올해 완독 권수 — 전체 기간 stats 가 아니라 올해만 센 값 */
  completed: number;
  /** 올해 목표 권수 (0이면 목표 없음) */
  target: number;
  isOwner: boolean;
  /** 주인에게만 — 목표가 없을 때 '올해 목표 정하기' */
  onSetGoal?: () => void;
  /** 누르면 올해 탭으로 */
  onOpenYear: () => void;
};

/**
 * 전체 보기 '서재' 묶음 맨 위 — 올해 목표 진행 한 줄(HJ, 2026-12-04).
 *
 * 기본 보기가 전체로 바뀌면서(2026-12-01) 올해 요약(YearSummary)이 올해 탭 안으로 들어갔다.
 * 전체 보기의 주인공은 '지금까지의 기록'이라 큰 요약 카드를 또 두지 않고, 진행 막대만 한 줄로 두고
 * 자세한 건 올해 탭으로 보낸다.
 *
 * 문구는 YearSummary 와 같은 getPaceMessage 를 쓴다 — 같은 숫자를 두 화면이 다르게 말하지 않게.
 */
export const YearGoalStrip = ({
  year,
  today,
  completed,
  target: goalTarget,
  isOwner,
  onSetGoal,
  onOpenYear,
}: YearGoalStripProps) => {
  // 방문자에게 목표는 "달성했을 때만" — YearSummary 와 같은 규칙(HJ, 2026-11-24)
  const target = isOwner || completed >= goalTarget ? goalTarget : 0;
  const hasGoal = target > 0;

  // 방문자에게 올해 0권 한 줄은 빈 성적표다 → 그리지 않는다
  if (!isOwner && completed === 0) return null;

  const pace = getReadingPace({ completed, target, year, today });
  const message = getPaceMessage({ pace, completed, target, isOwner });
  const progress = hasGoal
    ? Math.min(Math.round((completed / target) * 100), 100)
    : 0;

  return (
    <section className='flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-line-soft bg-card px-5 py-4'>
      <div className='min-w-0 flex-[1_1_260px]'>
        <p className='text-base font-bold text-text-strong'>
          {year}년 {completed}권 완독
          {hasGoal && ` · 목표 ${target}권`}
        </p>
        <p className='mt-0.5 break-keep text-sm text-text-subtle'>
          {message.headline}
        </p>
        {hasGoal && (
          <div
            role='progressbar'
            aria-label={`${year}년 독서 목표 진행률`}
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            className='mt-2.5 h-1.5 rounded-full bg-sunken'
          >
            <div
              className='h-full rounded-full bg-primary'
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
      </div>

      <div className='flex shrink-0 items-center gap-2'>
        {onSetGoal && !hasGoal && (
          <Button variant='outline' size='sm' onClick={onSetGoal}>
            올해 목표 정하기
          </Button>
        )}
        <Button
          variant='ghost'
          size='sm'
          className='text-text-body'
          onClick={onOpenYear}
        >
          올해 기록 보기
          <ChevronRight aria-hidden='true' />
        </Button>
      </div>
    </section>
  );
};
