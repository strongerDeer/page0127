'use client';

import { useEffect, useState } from 'react';

import {
  type LibraryProgress,
  parseLibraryProgress,
} from '@/entities/profile/model/libraryProgress';

export const LibraryProgressSummary = ({ ownerId }: { ownerId: string }) => {
  const [progress, setProgress] = useState<LibraryProgress | null>(null);
  useEffect(() => {
    let request: AbortController | undefined;
    const clear = () => {
      request?.abort();
      setProgress(null);
    };
    const refresh = () => {
      clear();
      if (document.visibilityState !== 'visible') return;
      const next = new AbortController();
      request = next;
      void fetch('/api/library-progress/' + encodeURIComponent(ownerId), {
        cache: 'no-store',
        signal: next.signal,
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (!next.signal.aborted) setProgress(parseLibraryProgress(data));
        })
        .catch(() => {});
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('pagehide', clear);
    return () => {
      request?.abort();
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('pagehide', clear);
    };
  }, [ownerId]);

  if (!progress) return null;
  return (
    <section
      aria-label='공개 독서 진행'
      className='flex flex-wrap gap-x-5 gap-y-2 rounded-2xl border border-line-soft bg-card px-4 py-3 text-sm text-text-body'
    >
      {progress.goalPercent !== undefined && (
        <p>
          올해 독서 목표 달성률{' '}
          <strong className='text-text-strong'>{progress.goalPercent}%</strong>
        </p>
      )}
      {progress.bingo && (
        <p>
          독서 빙고{' '}
          <strong className='text-text-strong'>
            {progress.bingo.size}×{progress.bingo.size} · {progress.bingo.lines}
            빙고
          </strong>
        </p>
      )}
    </section>
  );
}
