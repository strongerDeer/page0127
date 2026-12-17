import { bingoColors, boardProgress } from './progress';

import type { ReactNode } from 'react';

import styles from './bingo.module.css';

type Props = {
  size: number;
  read: number;
  wins: number;
  challenge: boolean;
  selector?: ReactNode;
  medal?: ReactNode;
  message?: string;
};

export const BingoProgress = ({
  size,
  read,
  wins,
  challenge,
  selector,
  medal,
  message,
}: Props) => {
  const { dots, level, count, hint, last } = boardProgress(
    size,
    read,
    wins,
    challenge
  );
  return (
    <div className={styles.progress}>
      <div className={styles.summary}>
        {medal}
        <div className={styles.summaryText}>
          <div className={styles.levelRow}>
            {selector ?? level} · {count}
          </div>
          <div className={styles.scoreRow}>
            <b>{wins} 빙고</b>
            {hint && <span data-last={last}>{hint}</span>}
          </div>
          {message && <span>{message}</span>}
        </div>
        {wins > 0 && (
          <span className={styles.stamp} aria-hidden='true'>
            BINGO!
          </span>
        )}
      </div>
      <span className='sr-only' role='status' aria-atomic='true'>
        {level} · {count} · {hint} {message} 총 {dots.length}줄 중 {wins}줄 완성
      </span>
      <div className={styles.dots} aria-hidden='true'>
        {dots.map((filled, i) => (
          <span
            key={i}
            data-filled={filled}
            style={{
              backgroundColor: filled ? bingoColors.mint : bingoColors.pending,
            }}
          />
        ))}
      </div>
    </div>
  );
};
