'use client';

import { useEffect, useState } from 'react';

import useEmblaCarousel from 'embla-carousel-react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

import { IntentPrefetchLink as Link } from '@/shared/ui/IntentPrefetchLink';

import { TypingArtwork } from '@/features/typing/ui/TypingArtwork';

import type { typingCards } from '@/features/typing/model/typingCards';

type Props = { works: typeof typingCards };
export const TypingBanner = ({ works }: Props) => {
  const [ref, api] = useEmblaCarousel({
    loop: true,
    breakpoints: { '(prefers-reduced-motion: reduce)': { duration: 0 } },
  });
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (!api) return;
    const sync = () => setCurrent(api.selectedScrollSnap());
    sync();
    api.on('select', sync);
    return () => {
      api.off('select', sync);
    };
  }, [api]);
  return (
    <section
      aria-label='추천 필사 작품'
      aria-roledescription='슬라이드'
      className='relative min-w-0 overflow-hidden rounded-2xl text-white'
      onKeyDown={(event) => {
        if (
          !api ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          !['ArrowLeft', 'ArrowRight'].includes(event.key)
        )
          return;
        event.preventDefault();
        const forward = event.key === 'ArrowRight';
        if (event.target instanceof HTMLAnchorElement)
          event.currentTarget
            .querySelector<HTMLButtonElement>(
              forward ? '[data-next]' : '[data-prev]'
            )
            ?.focus();
        if (forward) api.scrollNext();
        else api.scrollPrev();
      }}
    >
      <div ref={ref} className='h-full overflow-hidden'>
        <div className='flex h-full touch-pan-y'>
          {works.map((work, index) => (
            <Link
              key={work.slug}
              href={work.href}
              aria-hidden={index !== current}
              tabIndex={index === current ? 0 : -1}
              draggable={false}
              className={`relative isolate min-h-44 min-w-0 flex-[0_0_100%] overflow-hidden bg-linear-to-br p-[16px] focus-visible:outline-2 focus-visible:-outline-offset-4 sm:min-h-60 sm:p-7 lg:min-h-64 ${work.theme}`}
            >
              <span className='text-sm font-bold text-amber-200'>
                온라인 필사
              </span>
              <p className='mt-3 text-lg font-bold leading-tight sm:text-3xl'>
                {work.title}
                <br />첫 장을 직접 써 볼까요?
              </p>
              <span className='mt-6 inline-flex items-center gap-1 text-sm font-semibold'>
                필사 시작하기 <ArrowRight aria-hidden className='size-4' />
              </span>
              <TypingArtwork
                work={work}
                eager
                className='absolute bottom-2 right-0 -z-10 w-[55%] max-w-[22rem] lg:w-[60%]'
              />
            </Link>
          ))}
        </div>
      </div>
      {works.length > 1 && (
        <div className='absolute right-[4px] top-[4px] flex items-center text-xs font-semibold tabular-nums sm:right-3 sm:top-3'>
          <button
            data-prev
            type='button'
            aria-label='이전 작품'
            onClick={() => api?.scrollPrev()}
            className='grid size-[44px] place-items-center rounded-full hover:bg-white/15'
          >
            <ChevronLeft aria-hidden className='size-[20px]' />
          </button>
          <span aria-live='polite' aria-atomic='true'>
            <span className='sr-only'>{works[current].title} </span>
            {current + 1} / {works.length}
          </span>
          <button
            data-next
            type='button'
            aria-label='다음 작품'
            onClick={() => api?.scrollNext()}
            className='grid size-[44px] place-items-center rounded-full hover:bg-white/15'
          >
            <ChevronRight aria-hidden className='size-[20px]' />
          </button>
        </div>
      )}
    </section>
  );
};
