import { CtaLink } from '@/shared/lib/analytics/CtaLink';
import { withAuthEntry } from '@/shared/lib/attribution/authEntry';

import { computeProgress } from '@/entities/typing/model/pages';

import type { TypingWork } from '@/entities/typing';

/**
 * 내 필사 진행도 — 전체 몇 %, 27장 중 몇 장(로그인한 계정만 기록, HJ 2026-11-25).
 * 전체 %는 번역 전 장의 분량을 원문 길이로 어림해서 낸다(장이 추가될수록 정확해진다).
 */
export const TypingProgressCard = ({
  work,
  doneKeys,
  memberId,
  loginHref,
}: {
  work: TypingWork;
  doneKeys: string[];
  memberId: string | null;
  loginHref: string;
}) => {
  const progress = computeProgress(work, new Set(doneKeys));

  return (
    <section className='flex flex-col gap-4 rounded-2xl border border-line-soft bg-card p-5 sm:p-6'>
      <h2 className='text-lg font-bold text-text-strong'>내 필사 진행도</h2>

      {memberId ? (
        <>
          <div className='flex items-end gap-3'>
            <span className='text-4xl font-bold tabular-nums text-primary'>
              {progress.percent}
              <span className='text-xl'>%</span>
            </span>
            <span className='pb-1 text-sm text-text-subtle'>
              {work.unit === '장'
                ? `${work.chapters.length}장 중 ${progress.doneChapters}장 완료`
                : `장면 ${work.chapters.length}개 중 ${progress.doneChapters}개 완료`}{' '}
              · 지금까지 {progress.doneChars.toLocaleString()}자를 따라 썼어요
            </span>
          </div>
          <div
            className='h-2.5 overflow-hidden rounded-full bg-sunken'
            role='progressbar'
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            aria-label={`『${work.title}』 전체 필사`}
          >
            <div
              className='h-full rounded-full bg-primary'
              style={{ width: `${Math.max(progress.percent, 1)}%` }}
            />
          </div>
        </>
      ) : (
        <div className='rounded-xl bg-sunken px-4 py-5 text-sm text-text-body'>
          <p>
            로그인하면 다 쓴 쪽이 계정에 남아서, 폰과 PC 어디서든 이어 쓸 수
            있어요.
          </p>
          <CtaLink
            location='typing_progress_login'
            href={withAuthEntry(loginHref, 'typing_progress_login')}
            className='mt-3 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:bg-primary/90'
          >
            로그인하고 이어 쓰기
          </CtaLink>
        </div>
      )}

      <ol
        className={`grid gap-1.5 ${work.chapters.length > 9 ? 'grid-cols-9' : 'grid-cols-4'}`}
        aria-label={`${work.unit}별 진행`}
      >
        {progress.chapters.map((state, i) => (
          <li
            key={i}
            title={
              progress.chapterPages[i].total
                ? `${work.chapters[i].label} ${progress.chapterPages[i].done}/${progress.chapterPages[i].total}쪽`
                : work.chapters[i].label
            }
            className={`rounded-md py-1 text-center text-xs tabular-nums ${
              state === 'full'
                ? 'bg-primary font-bold text-primary-foreground'
                : state === 'half'
                  ? 'bg-accent font-bold text-text-strong'
                  : state === 'locked'
                    ? 'bg-sunken text-text-subtle/50'
                    : 'border border-line-soft text-text-subtle'
            }`}
          >
            {i + 1}
            {/* 다 쓴 쪽 / 전체 쪽(HJ 2026-11-26) — 회원만(비회원은 늘 0이라 빼 둔다) */}
            {memberId && progress.chapterPages[i].total > 0 && (
              <span className='block text-[0.625rem] font-normal leading-tight opacity-80'>
                {progress.chapterPages[i].done}/{progress.chapterPages[i].total}
              </span>
            )}
            <span className='sr-only'>
              {work.unit}{' '}
              {state === 'full'
                ? '다 씀'
                : state === 'half'
                  ? '쓰는 중'
                  : state === 'locked'
                    ? '준비 중'
                    : '안 씀'}
            </span>
          </li>
        ))}
      </ol>
      <p className='text-xs text-text-subtle'>
        진한 칸은 다 쓴 {work.unit}, 연한 칸은 쓰는 중인 {work.unit}이에요.
        {memberId && ' 숫자는 다 쓴 쪽 / 전체 쪽이에요.'}
      </p>
    </section>
  );
};
