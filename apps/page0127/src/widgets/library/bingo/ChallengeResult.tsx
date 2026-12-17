import { Trophy } from 'lucide-react';

import { badgeLevels } from '@/features/badge/model/badges';
import { BadgeMedal } from '@/features/badge/ui/BadgeMedal';

import { BingoProgress } from './BingoProgress';

import type { AccountState } from './account';
import type { ReactNode } from 'react';

type Props = {
  selector?: ReactNode;
  size: number;
  read: number;
  challenge: boolean;
  wins: number;
  status: AccountState['status'];
};

// Show this board's milestone even if a different year already earned a higher one.
export const ChallengeResult = ({
  size,
  status,
  wins,
  selector,
  read,
  challenge,
}: Props) => {
  const saved = status === 'saved' || status === 'archive';
  const level = badgeLevels('bingo').indexOf(size) + 1;

  return (
    <BingoProgress
      selector={selector}
      size={size}
      read={read}
      wins={wins}
      challenge={challenge}
      medal={
        saved ? (
          <span
            aria-label={`서재 배지 · ${size}×${size} ${size}빙고 달성`}
            role='img'
          >
            <BadgeMedal
              key={size}
              badge={{
                id: 'bingo',
                name: '독서 빙고',
                kind: 'growth',
                earned: true,
                level,
              }}
              size={33}
              reveal={status === 'saved'}
            />
          </span>
        ) : (
          <Trophy size={22} aria-hidden='true' />
        )
      }
      message={
        saved
          ? undefined
          : status === 'demo'
            ? '체험 중에는 배지가 저장되지 않아요.'
            : status === 'saving'
              ? '배지 기록을 저장하고 있어요.'
              : '배지 기록이 저장되지 않았어요.'
      }
    />
  );
};
