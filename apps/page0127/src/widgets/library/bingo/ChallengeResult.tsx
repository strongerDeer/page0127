import { Trophy } from 'lucide-react';

import { badgeLevels } from '@/features/badge/model/badges';
import { BadgeMedal } from '@/features/badge/ui/BadgeMedal';

import { sizes } from './board';

import type { AccountState } from './account';

import styles from './bingo.module.css';

type Props = { size: number; wins: number; status: AccountState['status'] };

// Show this board's milestone even if a different year already earned a higher one.
export const ChallengeResult = ({ size, status, wins }: Props) => {
  const final = size === sizes.at(-1);
  const saved = status === 'saved' || status === 'archive';
  const level = badgeLevels('bingo').indexOf(size) + 1;

  return (
    <div className={styles.result} data-final={final} role='status'>
      {saved ? (
        <BadgeMedal
          key={size}
          badge={{
            id: 'bingo',
            name: '독서 빙고',
            kind: 'growth',
            earned: true,
            level,
          }}
          size={51}
          reveal={status === 'saved'}
        />
      ) : (
        <Trophy size={32} aria-hidden='true' />
      )}
      <div>
        <b>
          {final
            ? '64권 완독! 모든 단계 완료'
            : `${sizes.indexOf(size) + 1}단계 완료 · ${size * size}권 완독`}
        </b>
        <div className={styles.resultInfo}>
          <span>
            {saved
              ? '서재 배지 · ' + size + '×' + size + ' 완주'
              : status === 'demo'
                ? '체험 중에는 배지가 저장되지 않아요.'
                : status === 'saving'
                  ? '완주 기록을 저장하고 있어요.'
                  : '완주 기록이 저장되지 않았어요.'}
          </span>
          <span className={styles.badge} data-win='true'>
            {wins} 빙고
          </span>
        </div>
      </div>
    </div>
  );
};
