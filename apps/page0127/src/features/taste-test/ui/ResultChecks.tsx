'use client';

import { useState } from 'react';

import { cn } from '@repo/ui';
import { Check } from 'lucide-react';

/**
 * "몇 개나 맞나요?" — 눌러서 맞는 것만 고르면 "5개 중 N개 맞아요".
 * 결과를 그냥 읽는 것보다 직접 눌러 본 결과에 더 공감한다(시안 HJ 12/3). 저장은 하지 않는다.
 */
export const ResultChecks = ({ checks }: { checks: readonly string[] }) => {
  const [on, setOn] = useState<boolean[]>(() => checks.map(() => false));
  const count = on.filter(Boolean).length;

  return (
    <>
      <div className='mt-3 grid gap-2'>
        {checks.map((c, i) => (
          <button
            key={c}
            type='button'
            aria-pressed={on[i]}
            onClick={() => setOn(on.map((v, j) => (j === i ? !v : v)))}
            className={cn(
              'flex items-start gap-3 rounded-xl border px-4 py-3 text-left text-[0.95rem] break-keep text-text-strong transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              on[i] ? 'border-primary bg-accent' : 'border-line bg-card'
            )}
          >
            <span
              aria-hidden
              className={cn(
                'mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border',
                on[i]
                  ? 'border-primary bg-primary text-white'
                  : 'border-line bg-card text-transparent'
              )}
            >
              <Check className='size-3.5' strokeWidth={3} />
            </span>
            {c}
          </button>
        ))}
      </div>
      <p
        aria-live='polite'
        className='mt-3 min-h-6 text-sm font-semibold text-primary'
      >
        {count > 0 &&
          `${checks.length}개 중 ${count}개 맞아요${count >= 4 ? ' — 거의 나잖아?' : ''}`}
      </p>
    </>
  );
};
