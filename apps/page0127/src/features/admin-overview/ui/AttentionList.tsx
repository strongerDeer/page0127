import Link from 'next/link';

import { AlertTriangle, ArrowRight, ListChecks } from 'lucide-react';

import type { AttentionItem } from '../lib/attention';

type AttentionListProps = { items: AttentionItem[] };

const TONE_CLS: Record<AttentionItem['tone'], string> = {
  danger:
    'border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10',
  warn: 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100',
};

/** 홈 맨 위 — 바로 확인할 일이 있을 때만 표시한다. */
export const AttentionList = ({ items }: AttentionListProps) => {
  if (items.length === 0) return null;

  return (
    <section>
      <h2 className='mb-3 flex items-center gap-2 text-sm font-semibold'>
        <ListChecks
          aria-hidden
          className='size-4 text-neutral-500 dark:text-neutral-400'
        />
        오늘 볼 것
      </h2>
      <ul className='flex flex-col gap-2'>
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              className={`flex items-center gap-3 rounded-lg border p-4 transition-colors ${TONE_CLS[item.tone]}`}
            >
              <AlertTriangle aria-hidden className='size-5' />
              <span className='text-sm font-medium'>{item.text}</span>
              <ArrowRight aria-hidden className='ml-auto size-4 shrink-0' />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
