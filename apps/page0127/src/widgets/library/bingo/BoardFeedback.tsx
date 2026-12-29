'use client';

import { type RefObject, useEffect, useRef, useState } from 'react';

import { newBoardFeedback } from './feedback';
import { bingoColors } from './progress';

import styles from './bingo.module.css';

const EFFECT_DURATION = 1450;
type Feedback = NonNullable<ReturnType<typeof newBoardFeedback>>;

const point = (index: number, size: number) => ({
  x: (index % size) * 100 + 50,
  y: Math.floor(index / size) * 100 + 50,
});

export const BoardFeedback = ({
  grid,
  owner,
  boardId,
  active,
  settled,
  size,
  marks,
}: {
  grid: RefObject<HTMLDivElement | null>;
  owner: string;
  boardId: string;
  active: boolean;
  settled: boolean;
  size: number;
  marks: string;
}) => {
  const fallback = useRef<string | null>(null);
  const [playing, play] = useState<{
    signature: string;
    started: number;
    feedback: Feedback;
  } | null>(null);
  const prefix = boardId + (active ? '|' : ':draft|');
  const signature = prefix + marks;

  useEffect(() => {
    if (!settled) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const bounces: Animation[] = [];
    const stop = () => bounces.forEach((animation) => animation.cancel());
    const frame = requestAnimationFrame(() => {
      // Keep just the last viewed board and its read mask in this browser tab
      // so a completion registered in the bookshelf can react on reopening.
      const key = 'page0127:bingo-feedback:' + owner;
      let previous = fallback.current;
      try {
        previous = sessionStorage.getItem(key) ?? previous;
        sessionStorage.setItem(key, signature);
      } catch {
        // An unavailable browser store only limits feedback to this open board.
      }
      fallback.current = signature;
      if (!active || preference.matches || !previous?.startsWith(prefix))
        return;
      const feedback = newBoardFeedback(previous.slice(prefix.length), marks);
      if (!feedback) return;

      for (const index of feedback.read) {
        const cover = grid.current?.querySelector(
          '[data-opens="' + index + '"] .' + styles.book
        );
        if (cover?.animate)
          bounces.push(
            cover.animate(
              [
                { transform: 'translateY(0) scale(1)' },
                { transform: 'translateY(-6%) scale(1.045)', offset: 0.38 },
                { transform: 'translateY(0) scale(1)' },
              ],
              { duration: 340, easing: 'ease-in-out' }
            )
          );
      }
      const started = performance.now();
      play({ signature, started, feedback });
    });
    function onPreference() {
      if (preference.matches) {
        stop();
        play(null);
      }
    }
    preference.addEventListener('change', onPreference);
    return () => {
      cancelAnimationFrame(frame);
      stop();
      preference.removeEventListener('change', onPreference);
    };
  }, [active, grid, marks, owner, prefix, settled, signature]);

  useEffect(() => {
    if (!playing) return;
    const timeout = window.setTimeout(() => play(null), EFFECT_DURATION);
    return () => clearTimeout(timeout);
  }, [playing]);

  if (playing?.signature !== signature) return null;
  const { wins, near } = playing.feedback;
  if (!wins.length && near === null) return null;

  const target = near === null ? null : point(near, size);
  return (
    <svg
      key={playing.started}
      className={styles.feedbackOverlay}
      viewBox={`0 0 ${size * 100} ${size * 100}`}
      preserveAspectRatio='none'
      aria-hidden='true'
    >
      {wins.map((line) => {
        const a = point(line[0], size);
        const b = point(line[line.length - 1], size);
        const dx = Math.sign(b.x - a.x) * 36;
        const dy = Math.sign(b.y - a.y) * 36;
        return (
          <line
            key={line[0] + ':' + line[line.length - 1]}
            className={styles.feedbackLine}
            x1={a.x - dx}
            y1={a.y - dy}
            x2={b.x + dx}
            y2={b.y + dy}
            stroke={bingoColors.mint}
            pathLength={1}
            vectorEffect='non-scaling-stroke'
          />
        );
      })}
      {target && (
        <path
          className={styles.feedbackCircle}
          transform={`translate(${target.x} ${target.y})`}
          d='M 17 -40 C -6 -50 -34 -40 -43 -14 C -52 14 -33 40 -8 44 C 20 49 43 30 44 5 C 45 -16 32 -35 13 -41'
          stroke={bingoColors.blue}
          pathLength={1}
          vectorEffect='non-scaling-stroke'
        />
      )}
    </svg>
  );
};
