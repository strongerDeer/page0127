import { ChevronRight, Pencil } from 'lucide-react';

import type { ReactNode } from 'react';

export const goalRing = (completed: number, target: number) => {
  const ratio = target > 0 ? completed / target : 0;
  const arc = ratio > 1 ? ratio % 1 || 1 : ratio;
  const degrees = arc * 360;
  // End the gradient at the leading edge of the extra lap.
  const background =
    ratio > 1
      ? `conic-gradient(from ${degrees}deg,#9eead8, #42cfbb 52%, #08aaa5 76%, #0878cb)`
      : `conic-gradient(#77e4c7, #08ac99 ${degrees}deg, #d6e6ef ${degrees}deg)`;
  const rounded = Math.round(ratio * 100);
  const percent =
    ratio < 1
      ? Math.min(rounded, 99)
      : ratio > 1
        ? Math.max(rounded, 101)
        : 100;
  return { percent, background, degrees };
};

export const YearGoalStrip = ({
  completed,
  target,
  onSetGoal,
  onOpenYear,
  children,
}: {
  completed: number;
  target: number;
  onSetGoal?: () => void;
  onOpenYear: () => void;
  children?: ReactNode;
}) => {
  const { percent, background, degrees } = goalRing(completed, target);
  return (
    <section
      aria-label='올해 독서 목표'
      className='flex flex-col gap-4 rounded-2xl bg-linear-to-r from-teal-50 to-blue-50 p-4 lg:flex-row lg:items-center lg:justify-between md:px-6 md:py-5 dark:from-teal-950 dark:to-slate-900'
    >
      <div className='flex min-w-0 items-center gap-2 sm:gap-4'>
        {target > 0 && (
          <button
            onClick={onOpenYear}
            className='relative grid size-16 shrink-0 place-items-center rounded-full text-[.9rem] font-extrabold text-teal-800 md:size-19 md:text-base dark:text-teal-200'
            aria-label={`목표 달성률 ${percent}%, 올해 독서 통계 보기`}
          >
            <span
              aria-hidden
              className='absolute inset-0 rounded-full'
              style={{
                background,
                maskImage:
                  'radial-gradient(closest-side,transparent 77%,black 79%)',
              }}
            />
            {completed > target && target > 0 && (
              <span
                aria-hidden
                className='absolute inset-0 flex justify-center'
                style={{ transform: `rotate(${degrees}deg)` }}
              >
                <span className='size-[11%] rounded-full bg-[#0878cb]' />
              </span>
            )}
            <span className={percent > 999 ? 'text-xs' : ''}>{percent}%</span>
          </button>
        )}
        <div className='min-w-0'>
          <button
            onClick={onSetGoal}
            className='inline-flex items-center gap-1 text-sm font-semibold text-text-body hover:text-primary'
          >
            {target ? '올해 완독 목표' : '올해 목표 정하기'}{' '}
            <Pencil size={13} aria-hidden />
          </button>
          <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
            <span className='inline-flex items-baseline gap-1 text-xs font-semibold text-text-subtle sm:text-sm'>
              <b className='text-xl sm:text-2xl font-extrabold tracking-tight text-text-strong md:text-3xl'>
                {completed}권
              </b>
              {target > 0 && '/ ' + target + '권'}
            </span>
            {target > 0 && (
              <span className='rounded-full bg-teal-100 px-2 py-1 text-xs font-bold text-teal-900'>
                {completed > target
                  ? `${completed - target}권 초과`
                  : completed === target
                    ? '목표 달성'
                    : `${target - completed}권 남음`}
              </span>
            )}
          </div>
        </div>
        <button
          type='button'
          onClick={onOpenYear}
          className='ml-auto inline-flex min-h-10 shrink-0 items-center gap-0.5 whitespace-nowrap text-xs font-semibold text-primary sm:text-sm lg:ml-2 lg:before:mr-3 lg:before:h-4 lg:before:w-px lg:before:bg-line'
        >
          올해 기록
          <ChevronRight size={14} aria-hidden />
        </button>
      </div>
      {children}
    </section>
  );
};
