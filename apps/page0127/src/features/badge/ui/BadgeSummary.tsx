'use client';

import { useMemo } from 'react';

import { ChevronRight, Trophy } from 'lucide-react';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { getBadgeEvidence } from '../model/badgeEvidence';
import { computeBadges } from '../model/badges';
import { applySealedBadges } from '../model/sealedBadges';
import { BadgeStack } from './BadgeStack';
import { BadgeTile } from './BadgeTile';

import type { Badge, BadgeInput } from '../model/badges';

import styles from './BadgeShelf.module.css';

type BadgeSummaryProps = BadgeInput & {
  username: string;
  isOwner: boolean;
  /** 방문자에게만 — 비공개 책으로 받은, 책 정보를 지운 배지 */
  sealedBadges?: Badge[];
};

/** 최신 획득순으로 정렬하고 실제 카드 폭에 온전히 들어가는 배지만 보여 준다. */
export const BadgeSummary = ({
  username,
  isOwner,
  books,
  readingGoal,
  firstTasteAnalysisAt,
  activity,
  sealedBadges,
}: BadgeSummaryProps) => {
  const badges = useMemo(
    () =>
      applySealedBadges(
        computeBadges({ books, readingGoal, firstTasteAnalysisAt, activity }),
        sealedBadges
      ),
    [books, readingGoal, firstTasteAnalysisAt, activity, sealedBadges]
  );
  const earned = badges
    .filter((badge) => badge.earned)
    .sort((a, b) => (b.earnedAt ?? '').localeCompare(a.earnedAt ?? ''));
  if (!earned.length && !isOwner) return null;

  return (
    <>
      <IntentPrefetchLink
        href={'/' + username + '/badges'}
        className='flex items-center gap-3 rounded-2xl border border-line-soft bg-card p-4 min-[761px]:hidden'
      >
        <span aria-hidden className='grid size-12 place-items-center'>
          {earned.length ? (
            <BadgeStack badge={earned[0]} size={40} />
          ) : (
            <Trophy className='text-primary' />
          )}
        </span>
        <span className='flex-1'>
          <b className='block text-sm text-text-strong'>배지 책장</b>
          <span className='text-xs text-text-subtle'>
            누적 {earned.length}종 획득
          </span>
        </span>
        <ChevronRight size={16} aria-hidden />
      </IntentPrefetchLink>
      <section
        aria-labelledby='badge-summary-title'
        className={`${styles.summary} hidden min-[761px]:block rounded-2xl border border-line-soft bg-card px-5 py-5 sm:px-6`}
      >
        <div className='flex items-center justify-between gap-2'>
          <h2
            id='badge-summary-title'
            className='text-sm font-bold text-text-strong'
          >
            배지 책장{' '}
            <span className='ml-1 font-medium text-text-subtle'>
              {isOwner
                ? `${earned.length} / ${badges.length}종`
                : `${earned.length}종`}
            </span>
          </h2>
          <IntentPrefetchLink
            href={`/${username}/badges`}
            className='inline-flex items-center gap-0.5 text-xs text-text-subtle hover:text-text-strong'
          >
            배지 전체 보기
            <ChevronRight className='size-3.5' aria-hidden />
          </IntentPrefetchLink>
        </div>
        {earned.length ? (
          <ul className={styles.summaryShelf} aria-label='획득한 배지 책장'>
            {earned.slice(0, 8).map((badge) => (
              <li
                key={`${badge.id}-${badge.level}`}
                className={styles.shelfItem}
              >
                <BadgeTile
                  evidence={getBadgeEvidence(badge, { books, readingGoal })}
                  badge={badge}
                  username={username}
                  size={76}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className='mt-3 text-xs text-text-subtle'>
            첫 완독을 기록하면 작은 책 한 권이 꽂혀요
          </p>
        )}
      </section>
    </>
  );
};
