'use client';

import { useState } from 'react';

import Link from 'next/link';

import { ArrowRight, X } from 'lucide-react';

import { typingCards, type TypingWorkSlug } from '../model/typingCards';
import { TypingArtwork } from './TypingArtwork';

export const TypingRecommendation = ({
  current,
}: {
  current: TypingWorkSlug;
}) => {
  const [closed, setClosed] = useState(false);
  const work = typingCards.find((item) => item.slug !== current);
  if (closed || !work) return null;
  // 본문 64rem 양쪽에 각각 여백 1.5rem + 카드 10rem + 바깥 여백 1.5rem 확보
  return (
    <aside
      aria-label='다른 작품'
      className='absolute inset-y-0 left-full z-10 ml-6 hidden w-40 min-[90rem]:block min-[96rem]:w-48'
    >
      <div className='sticky top-24 overflow-hidden rounded-2xl border border-line bg-card shadow-sm transition-shadow duration-200 has-[a:hover]:shadow-md motion-safe:transition-[box-shadow,translate] motion-safe:has-[a:hover]:-translate-y-0.5 motion-reduce:transition-none'>
        <div className='flex items-center justify-between px-3 text-sm font-bold text-text-strong'>
          다른 작품
          <button
            type='button'
            aria-label='다른 작품 배너 닫기'
            onClick={() => setClosed(true)}
            className='-mr-2 grid size-11 place-items-center rounded-full text-text-subtle transition-colors hover:bg-accent hover:text-text-strong focus-visible:-outline-offset-4 motion-reduce:transition-none'
          >
            <X aria-hidden className='size-4' />
          </button>
        </div>
        <Link
          href={work.href}
          className='group/work block focus-visible:-outline-offset-4'
        >
          <div
            className={
              'flex aspect-[1.85] items-end bg-linear-to-br px-1 pb-3 ' +
              work.theme
            }
          >
            <TypingArtwork work={work} className='h-auto w-full' />
          </div>
          <div className='flex flex-col gap-1 p-3'>
            <strong className='text-sm text-text-strong'>{work.title}</strong>
            <span className='text-xs text-text-subtle'>{work.desc}</span>
            <span className='mt-3 flex items-center gap-1 text-sm font-bold text-primary'>
              필사하기{' '}
              <ArrowRight
                aria-hidden
                className='size-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover/work:translate-x-1 motion-safe:group-focus-visible/work:translate-x-1'
              />
            </span>
          </div>
        </Link>
      </div>
    </aside>
  );
};
