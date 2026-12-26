'use client';

import { useEffect, useState } from 'react';

import useEmblaCarousel from 'embla-carousel-react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from 'lucide-react';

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
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  const running = !paused && !reduced && !hover && works.length > 1;
  useEffect(() => {
    if (!api || !running) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) api.scrollNext();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [api, running]);
  return (
    <section
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={(event) => {
        if (!event.target.closest('[data-toggle]')) setPaused(true);
      }}
      onPointerDownCapture={(event) => {
        if (!(event.target as Element).closest('[data-toggle]'))
          setPaused(true);
      }}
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
              className={`relative isolate min-h-44 min-w-0 flex-[0_0_100%] overflow-hidden bg-linear-to-br p-[16px] focus-visible:outline-2 focus-visible:-outline-offset-4 pb-28 sm:min-h-60 sm:p-7 sm:pb-24 lg:min-h-64 ${work.theme}`}
            >
              <span className='text-sm font-bold text-amber-200'>
                온라인 필사
              </span>
              <p className='mt-3 text-lg font-bold leading-tight sm:text-3xl'>
                {work.title}
                <br />첫 장을 직접 써 볼까요?
              </p>
              <span className='mt-4 inline-flex items-center gap-1 text-sm font-semibold'>
                필사 시작하기 <ArrowRight aria-hidden className='size-4' />
              </span>
              <TypingArtwork
                work={work}
                eager
                className='absolute bottom-16 right-3 -z-10 w-[52%] max-w-[22rem] sm:right-5 sm:w-[48%]'
              />
            </Link>
          ))}
        </div>
      </div>
      {works.length > 1 && (
        <div className='absolute bottom-5 right-5 flex items-center gap-1 rounded-full bg-black/30 px-2 py-1 text-white backdrop-blur-sm md:right-8'>
          <button
            data-prev
            type='button'
            aria-label='이전 작품'
            onClick={() => api?.scrollPrev()}
            className='flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-white/20'
          >
            <ChevronLeft aria-hidden className='size-4' />
          </button>
          <span
            className='px-1 text-xs tabular-nums'
            aria-live={running ? 'off' : 'polite'}
            aria-atomic='true'
          >
            <span className='sr-only'>{works[current].title} </span>
            {current + 1} / {works.length}
          </span>
          <button
            data-next
            type='button'
            aria-label='다음 작품'
            onClick={() => api?.scrollNext()}
            className='flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-white/20'
          >
            <ChevronRight aria-hidden className='size-4' />
          </button>
          {!reduced && (
            <button
              data-toggle
              type='button'
              aria-label={paused ? '자동 넘김 시작' : '자동 넘김 정지'}
              onClick={() => setPaused(!paused)}
              className='ml-1 flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-white/20'
            >
              {paused ? (
                <Play aria-hidden className='size-3.5' />
              ) : (
                <Pause aria-hidden className='size-3.5' />
              )}
            </button>
          )}
        </div>
      )}
    </section>
  );
};
