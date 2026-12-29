'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import { ArrowRight, Check, Download, RotateCcw, Sparkles } from 'lucide-react';

import { moments, momentsTitle } from '@/entities/reader-bingo/moments';

import { winningLines } from './board';
import { BoardFeedback } from './BoardFeedback';
import { bingoColors } from './progress';
import { recordSelection } from './recordSelection';

import styles from './bingo.module.css';

export const ReaderBingo = ({
  title = momentsTitle,
  shelfHref = '/dashboard',
  labels = moments.map((m) => m.text),
  version = 0,
}: {
  title?: string;
  shelfHref?: string;
  labels?: string[];
  version?: number;
}) => {
  const [marked, setMarked] = useState(() => moments.map(() => false));
  const [image, setImage] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const visitedVersion = useRef<number | null>(null);
  // Count actual visible visits, not prefetches, link previews or hidden tabs.
  useEffect(() => {
    if (visitedVersion.current === version) return;
    function visit() {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', visit);
      visitedVersion.current = version;
      recordSelection(version, null);
    }
    document.addEventListener('visibilitychange', visit);
    visit();
    return () => document.removeEventListener('visibilitychange', visit);
  }, [version]);
  const wins = winningLines(marked);
  const winning = new Set(wins.flat());
  const count = marked.filter(Boolean).length;
  function update(next: boolean[]) {
    recordSelection(version, next);
    setMarked(next);
    setError(false);
    setImage('');
  }
  async function preview() {
    setBusy(true);
    setError(false);
    try {
      const { makeReaderPoster } = await import('./poster');
      setImage(makeReaderPoster(marked, labels, title));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={styles.guest}>
      <section className={styles.paper} data-clarity-mask='true'>
        <header>
          <h1>{title}</h1>
          <Sparkles aria-hidden='true' size={34} color='var(--blue-500)' />
        </header>
        {image ? (
          <>
            <b>공유 미리보기</b>
            {/* eslint-disable-next-line @next/next/no-img-element -- Local PNG can also be saved via long press. */}
            <img className={styles.preview} src={image} alt={title + ' 결과'} />
            <p>
              PNG 파일은 기기에 저장돼요. 저장이 안 되면 이미지를 길게 눌러
              주세요.
            </p>
            <div className={styles.actions}>
              <button onClick={() => setImage('')}>판으로 돌아가기</button>
              <a
                className={styles.primary}
                href={image}
                download='page0127-reading-moments.png'
                onClick={() => recordSelection(version, marked, true)}
              >
                PNG 저장
              </a>
            </div>
          </>
        ) : (
          <>
            <div className={styles.score}>
              <span>뜨끔한 칸을 눌러 보세요.</span>
              <b aria-live='polite'>
                {count}/{moments.length}개{' '}
                <span className={styles.badge} data-win={!!wins.length}>
                  {wins.length} 빙고
                </span>
              </b>
            </div>
            <div ref={grid} className={styles.prompts}>
              {labels.map((text, i) => (
                <button
                  key={text}
                  aria-pressed={marked[i]}
                  data-win={winning.has(i)}
                  disabled={busy}
                  aria-label={
                    text.replaceAll('\n', ' ') +
                    (winning.has(i) ? ' 빙고 완성' : '')
                  }
                  onClick={() =>
                    update(marked.map((on, j) => (i === j ? !on : on)))
                  }
                >
                  <svg
                    className={styles.momentIcon}
                    data-bingo-feedback-mark={i}
                    viewBox='0 0 24 24'
                    fill='none'
                    stroke='currentColor'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    aria-hidden='true'
                  >
                    <path d={moments[i].icon} />
                  </svg>
                  <span>{text}</span>
                  {marked[i] && (
                    <Check
                      className={styles.tick}
                      data-bingo-feedback-mark={i}
                      aria-hidden='true'
                      strokeWidth={3}
                    />
                  )}
                </button>
              ))}
              <BoardFeedback
                grid={grid}
                boardId={String(version)}
                size={Math.sqrt(moments.length)}
                marks={marked.map((mark) => (mark ? '1' : '0')).join('')}
                circleColor={bingoColors.mint}
              />
            </div>
            <p>가로, 세로, 대각선으로 네 칸이 모이면 빙고!</p>
            <div className={styles.actions}>
              <button
                disabled={busy || !count}
                onClick={() => update(moments.map(() => false))}
              >
                <RotateCcw size={15} />
                다시 하기
              </button>
              <button
                className={styles.primary}
                disabled={busy}
                onClick={preview}
              >
                <Download size={16} />
                {busy ? '그리는 중…' : '이미지 저장'}
              </button>
            </div>
            <p>새로고침하면 체크가 사라져요. 결과는 이미지로 남겨 주세요.</p>
            {version > 0 && (
              <details className='text-center text-xs text-text-body'>
                <summary className='cursor-pointer'>참여 통계 안내</summary>
                <p>
                  브라우저 쿠키(30일)로 중복 방문을 구분하고 처음 들어온 경로와
                  스레드 게시글별 링크 방문, 참여 여부, 선택한 칸과 PNG 저장
                  클릭, 비회원 참여 후 7일 내 가입 여부를 집계해요. 빙고 통계에
                  계정 정보는 저장하지 않아요.
                </p>
              </details>
            )}
            {error && (
              <p role='alert'>이미지를 만들지 못했어요. 다시 시도해 주세요.</p>
            )}
          </>
        )}
        <div className={styles.invite}>
          <Link href={shelfHref} prefetch={false}>
            내 책으로 독서 빙고 만들기 <ArrowRight size={16} />
          </Link>
          <p>
            로그인 후 내 서재의 ‘읽고 싶어요’에서 빈 판으로도 시작할 수 있어요.
          </p>
        </div>
      </section>
    </main>
  );
};
