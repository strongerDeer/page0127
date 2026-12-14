'use client';

import { useCallback, useEffect, useState } from 'react';

import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';

import { mapCardAlt, type StoryImage } from '@/entities/story';
import { StoryPreviewImage } from '@/entities/story/ui/StoryPreviewImage';

import styles from './MapCardSlider.module.css';

type MapCardSliderProps = {
  cards: StoryImage[];
  /** 카드 alt 를 비워 두면 "이 설명 (n/N)"으로 채운다 */
  fullAlt: string;
  /** 슬라이드 묶음 이름(스크린 리더) — "혼모노 인물관계도 카드" */
  label: string;
  /** 지금 보고 있는 카드를 크게 보기 */
  onZoom: (card: StoryImage, alt: string) => void;
  /** 전체 그림이 따로 있으면 "한 장으로 전체 보기" 버튼을 단다(대온실 폰 화면) */
  onOpenFull?: () => void;
  /** 첫 카드를 바로 받을지 — 본문 중간 슬라이드는 false(CharacterMap priority) */
  priority?: boolean;
};

/**
 * 관계도 카드 슬라이드 (HJ 2026-12-01 B안: embla-carousel).
 *
 * - 폰: 카드가 화면 폭 86%, 다음 카드 끝이 살짝 보여 "밀면 넘어간다"를 알려 준다. 스와이프로 넘긴다
 * - PC: 가운데 한 장(500px) + 앞뒤 카드는 흐리게, 그 위에 ‹ › 버튼. 마우스로 끌어도 넘어간다
 * - 키보드: 슬라이드 칸에 포커스 → ←/→. 점 버튼으로 바로 가기
 *
 * 카드 그림(img)과 alt 는 서버 HTML 에 모두 들어간다 — embla 는 브라우저에서 위치만 옮기므로
 * 이미지 검색·JS 꺼진 화면에도 그림은 그대로 있다.
 * 번호 "1 / 4"는 눈으로 보는 글자와 스크린 리더가 읽는 문장을 나눴다(HJ 2026-12-01: 번호 없는 대온실 카드도 위치가 보이게).
 *  - 보이는 "1 / 4"는 aria-hidden — "슬래시"로 읽히지 않게, 그리고 아래 aria-live 와 두 번 읽히지 않게
 *  - aria-live 문장 "4장 중 1번째 카드"는 넘길 때마다 한 번 읽는다
 */
export const MapCardSlider = ({
  cards,
  fullAlt,
  label,
  onZoom,
  onOpenFull,
  priority = true,
}: MapCardSliderProps) => {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'center',
    // 폰: 첫·끝 카드를 가장자리에 붙인다(빈 칸 없이). PC: 첫 카드도 가운데 — 앞뒤 흐린 카드 자리를 맞춘다
    containScroll: 'trimSnaps',
    breakpoints: { '(min-width: 768px)': { containScroll: false } },
  });
  const [selected, setSelected] = useState(0);
  // 처음 넘길 때 뒤쪽까지 연다. 점으로 건너뛰는 도중에 이전 그림이 사라지지 않게 한다.
  const [started, setStarted] = useState(false);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(cards.length > 1);

  const sync = useCallback(() => {
    if (!emblaApi) return;
    setSelected(emblaApi.selectedScrollSnap());
    setCanPrev(emblaApi.canScrollPrev());
    setCanNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    // 처음 상태(0번째·이전 없음)는 useState 기본값과 같아 바로 sync 하지 않는다 — 이벤트로만 맞춘다
    // reInit: 화면 폭이 바뀌어 폰↔PC 설정이 갈릴 때
    const start = () => setStarted(true);
    emblaApi.on('pointerDown', start).on('select', start);
    emblaApi.on('select', sync).on('reInit', sync);
    return () => {
      emblaApi.off('pointerDown', start).off('select', start);
      emblaApi.off('select', sync).off('reInit', sync);
    };
  }, [emblaApi, sync]);

  const total = cards.length;
  const altOf = (index: number) =>
    mapCardAlt({ card: cards[index], index, total, fullAlt });

  return (
    <div className='flex flex-col gap-3'>
      <div
        role='region'
        aria-roledescription='carousel'
        aria-label={label}
        // 키보드로 넘기기 — 칸에 포커스가 있을 때만 화살표를 가로챈다
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            emblaApi?.scrollPrev();
          } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            emblaApi?.scrollNext();
          }
        }}
        className='relative rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
      >
        {/* Embla가 붙기 전에도 절대 위치인 sr-only 문구가 이 영역 안에서 잘리게 한다.
            위치 기준이 바깥이면 뒤쪽 버튼의 문구가 모바일 문서 폭까지 늘린다. */}
        <div ref={emblaRef} className='relative overflow-hidden'>
          {/* touch-pan-y: 세로 스크롤은 브라우저에, 가로 끌기는 embla 에 */}
          <div className='flex touch-pan-y gap-2.5 md:gap-4'>
            {cards.map((card, index) => (
              <div
                key={card.src}
                role='group'
                aria-roledescription='slide'
                aria-label={`${index + 1} / ${total}`}
                className={`min-w-0 shrink-0 grow-0 basis-[86%] transition-opacity duration-300 md:basis-[500px] ${
                  index === selected ? '' : 'md:opacity-35'
                }`}
              >
                {/* 카드 그림 자체도 누를 수 있다(HJ 2026-12-06 A안 — Clarity 데드클릭: 폰에서 그림을 눌러도 반응이 없었다).
                    - 가운데 카드: 크게 보기 / 옆에 걸친 카드: 그 카드로 넘기기(누른 것과 다른 카드가 열리지 않게)
                    - tabIndex -1: 카드마다 Tab 칸이 생기지 않게. 키보드는 슬라이드 칸 ←/→ + 아래 '크게 보기' 버튼
                    - 버튼 이름 = 그림 alt + 안 보이는 동작 글자. aria-label 을 주면 안쪽 alt 를 덮어써 그림 설명이 안 읽힌다(HJ 2026-12-06 1안)
                    - 스와이프하다 손을 뗄 때의 click 은 embla 가 막는다(끈 거리 > dragThreshold 면 preventClick) */}
                <button
                  type='button'
                  tabIndex={-1}
                  data-distant={(!started && index > 1) || undefined}
                  style={{ aspectRatio: card.width + ' / ' + card.height }}
                  onClick={() => {
                    if (index === selected) onZoom(card, altOf(index));
                    else emblaApi?.scrollTo(index);
                  }}
                  className={`${styles.card} block w-full rounded-xl ${
                    index === selected ? 'cursor-zoom-in' : 'cursor-pointer'
                  }`}
                >
                  <StoryPreviewImage
                    src={card.src}
                    width={card.width}
                    height={card.height}
                    alt={altOf(index)}
                    sizes='(min-width: 768px) 500px, calc(86vw - 32px)'
                    className='h-auto w-full rounded-xl border border-line'
                    loading='lazy'
                    fetchPriority={
                      index === 0 ? (priority ? 'high' : 'auto') : 'low'
                    }
                    draggable={false}
                  />
                  <span className='sr-only'>
                    <span className={styles.description}>{altOf(index)} </span>
                    {index === selected ? '크게 보기' : '이 카드로 넘기기'}
                  </span>
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* ‹ › — PC 에서만(폰은 스와이프). 흐린 앞뒤 카드 위에 놓인다 */}
        <button
          type='button'
          onClick={() => emblaApi?.scrollPrev()}
          disabled={!canPrev}
          aria-label='이전 카드'
          className='absolute top-1/2 left-2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-background/95 text-text-strong shadow-md transition-opacity disabled:opacity-35 max-md:hidden'
        >
          <ChevronLeft aria-hidden='true' className='size-5' />
        </button>
        <button
          type='button'
          onClick={() => emblaApi?.scrollNext()}
          disabled={!canNext}
          aria-label='다음 카드'
          className='absolute top-1/2 right-2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-background/95 text-text-strong shadow-md transition-opacity disabled:opacity-35 max-md:hidden'
        >
          <ChevronRight aria-hidden='true' className='size-5' />
        </button>

        {/* 넘길 때마다 스크린 리더가 몇 번째인지 읽는다 */}
        <p className='sr-only' aria-live='polite'>
          {`${total}장 중 ${selected + 1}번째 카드`}
        </p>
      </div>

      <div className='flex items-center justify-between gap-3'>
        <div className='flex flex-wrap items-center gap-1.5'>
          {cards.map((card, index) => (
            <button
              key={card.src}
              type='button'
              onClick={() => emblaApi?.scrollTo(index)}
              aria-label={`${index + 1}번 카드로`}
              aria-current={index === selected ? 'true' : undefined}
              className='grid min-h-[24px] min-w-[24px] shrink-0 place-items-center'
            >
              <span
                className={`block h-[7px] rounded-full transition-all ${
                  index === selected ? 'w-5 bg-text-strong' : 'w-[7px] bg-line'
                }`}
              />
            </button>
          ))}
          {/* 보이는 번호 — 읽기는 위 aria-live 가 맡는다 */}
          <span
            aria-hidden='true'
            className='ml-1.5 text-xs text-text-subtle tabular-nums'
          >
            {selected + 1} / {total}
          </span>
        </div>
        <div className='flex shrink-0 items-center gap-2'>
          {onOpenFull && (
            <button
              type='button'
              onClick={onOpenFull}
              className='rounded-full border border-line px-3 py-1.5 text-xs text-text-strong'
            >
              한 장으로 전체 보기
            </button>
          )}
          <button
            type='button'
            onClick={() => onZoom(cards[selected], altOf(selected))}
            className='inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs text-text-strong'
          >
            <Maximize2 aria-hidden='true' className='size-3.5' />
            크게 보기
          </button>
        </div>
      </div>
    </div>
  );
};
