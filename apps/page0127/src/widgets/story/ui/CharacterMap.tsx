'use client';

import { useRef, useState, useSyncExternalStore } from 'react';

import dynamic from 'next/dynamic';

import { cn } from '@repo/ui';
import { GalleryHorizontal, Maximize2, Network } from 'lucide-react';

import { StoryPreviewImage } from '@/entities/story/ui/StoryPreviewImage';

import { MapCardSlider } from './MapCardSlider';

import type { StoryImage } from '@/entities/story';

type MapView = 'full' | 'cards';
const desktop = '(min-width: 48rem)';
const subscribeToWidth = (notify: () => void) => {
  const media = window.matchMedia(desktop);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
};
const defaultView = (): MapView =>
  window.matchMedia(desktop).matches ? 'full' : 'cards';

const views = [
  { value: 'full', name: '전체 관계도', Icon: Network },
  { value: 'cards', name: '카드로 보기', Icon: GalleryHorizontal },
] as const;

type CharacterMapProps = {
  /** 관계도 전체 그림 — 없으면 카드만으로 슬라이드(2026-12-01 혼모노) */
  full: StoryImage | null;
  cards: StoryImage[];
  /** 책 제목(없으면 글 제목) — 그림 설명이 비었을 때 "{title} 인물관계도" */
  title: string;
  /**
   * 칸 이름 — 크게 보기 창·슬라이드 묶음의 이름(스크린 리더)과 빈 그림 설명에 쓴다.
   * 기본 "{title} 인물관계도". 본문 그림 묶음 슬라이드(HJ 2026-12-07 A안)는 관계도가 아니라 따로 넘긴다.
   */
  label?: string;
  /**
   * 첫 그림을 바로 받을지(priority). 기본 true — 관계도는 글 위쪽의 큰 그림이라서.
   * 본문 중간의 그림 묶음은 화면 밖에서 시작하니 false 로 넘겨 첫 화면 그림과 다투지 않게 한다.
   */
  priority?: boolean;
};

// 확대 창 안쪽은 열 때 불러온다(ssr:false — 서버 HTML 에는 필요 없는 부분)
const CharacterMapViewer = dynamic(
  () => import('./CharacterMapViewer').then((m) => m.CharacterMapViewer),
  {
    ssr: false,
    loading: () => <p className='p-4 text-sm text-text-subtle'>불러오는 중…</p>,
  }
);

/**
 * 인물관계도 — 전체 그림과 카드(슬라이드)를 화면에 맞게 고른다. 누르면 크게 보기.
 *
 * | 가진 것          | PC                | 폰            |
 * | 전체 그림만       | 전체 그림          | 전체 그림      |
 * | 전체 그림 + 카드  | 전체 그림 기본     | 카드 기본      |
 * | 카드만           | 카드 슬라이드(혼모노) | 카드 슬라이드  |
 *
 * 그림과 alt 는 서버 HTML 에 그대로 들어가므로(클라이언트 컴포넌트도 처음엔 서버에서 그린다)
 * 이미지 검색에는 영향이 없다.
 *
 * - 확대 창은 <dialog>: ESC 닫기·포커스 가두기·배경 막기를 브라우저가 해 준다
 * - 확대·이동(핀치·+/−·두 번 탭)은 CharacterMapViewer 가 맡는다. 연 그림(전체 또는 보던 카드)만 넘긴다
 * - 화면 폭에 따라 둘 중 하나는 숨겨진다. preload 대신 lazy와 fetchPriority로 보이는 쪽만 먼저 받고 확대 창은 원본을 쓴다.
 */
export const CharacterMap = ({
  full,
  cards,
  title,
  label = `${title} 인물관계도`,
  priority = true,
}: CharacterMapProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // 크게 보기로 연 그림. null 이면 닫힘
  const [zoomed, setZoomed] = useState<StoryImage | null>(null);

  const open = (image: StoryImage) => {
    setZoomed(image);
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();

  const hasCards = cards.length > 0;
  const fullAlt = full?.alt.trim() || label;
  // 첫 HTML은 CSS로 화면에 맞춘다. 직접 선택한 다음에는 화면을 돌려도 그 선택을 유지한다.
  const responsiveView = useSyncExternalStore(
    subscribeToWidth,
    defaultView,
    () => null
  );
  const [choice, setChoice] = useState<MapView | null>(null);
  const view =
    full && hasCards ? (choice ?? responsiveView) : full ? 'full' : 'cards';

  return (
    <>
      {full && hasCards && (
        <div
          role='group'
          aria-label='인물관계도 보기 방식'
          className='inline-flex max-w-full gap-1 self-start rounded-full bg-sunken p-1'
        >
          {views.map(({ value, name, Icon }) => (
            <button
              key={value}
              type='button'
              aria-pressed={view === value}
              onClick={() => setChoice(value)}
              className='inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold text-text-body transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-primary aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm sm:px-4'
            >
              <Icon aria-hidden className='size-4' />
              {name}
            </button>
          ))}
        </div>
      )}
      {full && (
        <button
          type='button'
          onClick={() => open(full)}
          className={cn(
            'group relative w-full cursor-zoom-in overflow-hidden rounded-xl border border-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            view === null
              ? 'block max-md:hidden'
              : view === 'full'
                ? 'block'
                : 'hidden'
          )}
          aria-label={`${label} 크게 보기`}
        >
          <StoryPreviewImage
            src={full.src}
            width={full.width}
            height={full.height}
            alt={full.alt}
            sizes='(min-width: 768px) 720px, 100vw'
            className='h-auto w-full'
            loading='lazy'
            fetchPriority={priority ? 'high' : 'auto'}
          />
          <span className='absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-text-strong/80 px-3 py-1.5 text-xs text-background'>
            <Maximize2 aria-hidden='true' className='size-3.5' />
            크게 보기
          </span>
        </button>
      )}

      {hasCards && (
        <div
          className={
            view === null ? 'md:hidden' : view === 'full' ? 'hidden' : undefined
          }
        >
          <MapCardSlider
            cards={cards}
            fullAlt={fullAlt}
            label={`${label} 카드`}
            priority={priority}
            onZoom={open}
          />
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-label={`${label} 크게 보기`}
        onClose={() => setZoomed(null)}
        className='m-auto h-dvh max-h-dvh w-screen max-w-none bg-background p-0 text-text-strong backdrop:bg-black/70 md:h-[90dvh] md:w-[min(1200px,95vw)] md:rounded-xl'
        // 배경(창 바깥)을 누르면 닫는다 — dialog 자신이 클릭 대상일 때가 바깥이다
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        {/* 닫힌 <dialog> 는 display:none 이라 그 안에서 창 크기를 재면 0 이 나온다 → 열려 있을 때만 그린다.
            key: 다른 그림을 열면 배율을 처음부터 다시 맞춘다 */}
        {zoomed && (
          <CharacterMapViewer key={zoomed.src} image={zoomed} onClose={close} />
        )}
      </dialog>
    </>
  );
};
