'use client';

import { type PointerEvent, useRef } from 'react';

/** 홈 표지 기본값 — AboutHero.module.css 의 --cover/--cover-ink/--belt 와 같다 */
const DEFAULT_COVER = { bg: '#0969e0', fg: '#fbf1e6' };
const DEFAULT_BELT = {
  eyebrow: '2026 독서 기록 서비스',
  head: '“읽은 책이 쌓이면,\n책장이 나를 소개한다”',
  foot: '한 권을 꽂는 순간, 당신의 서재가 시작됩니다',
  bg: '#f6efe2',
  fg: '#14294e',
};

/** 미리보기에 그릴 표지 — 없으면 기본 파란 표지 */
export type PreviewCover = {
  bg: string;
  fg: string;
  /** 비우면 기본 제목 */
  title: string;
  showNumber: boolean;
  /** 비우면 0127 */
  number: string;
  art: { url: string; x: number; y: number; w: number } | null;
};

/** 미리보기에 그릴 띠지 — 없으면 기본 띠지 문구 */
export type PreviewBelt = {
  eyebrow: string;
  line1: string;
  line2: string;
  sub: string;
  bg: string;
  fg: string;
  art: string | null;
};

type CoverPreviewProps = {
  cover?: PreviewCover | null;
  belt?: PreviewBelt | null;
  /** 그림을 끌어 옮기면 표지 기준 % 로 알려 준다(표지 편집에서만) */
  onMoveArt?: (x: number, y: number) => void;
  disabled?: boolean;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * 홈 앞표지 미리보기 — 실제 표지와 같은 비율(0.7)·배치(띠지 아래 31%)를 작게 그린다.
 *
 * 그림은 끌어서 옮길 수 있다. 위치는 픽셀이 아니라 표지 기준 % 로 저장하므로
 * 이 작은 미리보기에서 맞춘 자리가 홈의 큰 표지에서도 같은 자리다.
 */
export const CoverPreview = ({
  cover = null,
  belt: customBelt = null,
  onMoveArt,
  disabled,
}: CoverPreviewProps) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const coverBg = cover?.bg ?? DEFAULT_COVER.bg;
  const coverFg = cover?.fg ?? DEFAULT_COVER.fg;
  const showNumber = !cover || cover.showNumber;
  const number = cover?.number.trim() || '0127';
  const art = cover?.art ?? null;
  const title = cover?.title.trim()
    ? cover.title
    : '읽은 책을 꽂아 두면,\n책장이 취향을 말해 줍니다';
  const isCustomBelt = customBelt !== null;
  const belt = customBelt
    ? {
        eyebrow: customBelt.eyebrow,
        head: `${customBelt.line1}\n${customBelt.line2}`,
        foot: `${customBelt.sub} →`,
        bg: customBelt.bg,
        fg: customBelt.fg,
      }
    : DEFAULT_BELT;

  // 끄는 동안 포인터를 붙잡아 두어 미리보기 밖으로 나가도 계속 따라오게 한다
  const moveTo = (e: PointerEvent) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || !onMoveArt) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    onMoveArt(
      round1(Math.min(100, Math.max(0, x))),
      round1(Math.min(100, Math.max(0, y)))
    );
  };

  return (
    <div
      ref={frameRef}
      className='relative isolate overflow-hidden rounded-r-md shadow-md'
      style={{
        width: 210,
        aspectRatio: '0.7',
        background: coverBg,
        color: coverFg,
        padding: '9% 9% 0 13%',
        fontSize: 210 * 0.063,
      }}
    >
      {art && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={art.url}
          alt='표지 그림 — 끌어서 옮기기'
          draggable={false}
          onPointerDown={(e) => {
            if (disabled || !onMoveArt) return;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) moveTo(e);
          }}
          className={`absolute -z-10 h-auto touch-none select-none ${onMoveArt ? 'cursor-move' : ''}`}
          style={{
            left: `${art.x}%`,
            top: `${art.y}%`,
            width: `${art.w}%`,
            transform: 'translate(-50%, -50%)',
          }}
        />
      )}
      {showNumber && (
        <span
          aria-hidden='true'
          className='pointer-events-none absolute font-extrabold'
          style={{
            left: '11%',
            bottom: '29%',
            fontSize: 210 * 0.36,
            lineHeight: 0.8,
            letterSpacing: '-0.06em',
            // 홈과 같은 음각(AboutHero.module.css .bigNumOverArt) — 그림이 있으면 곱하기로 비친다
            ...(art
              ? { color: 'rgb(240 240 240)', mixBlendMode: 'multiply' as const }
              : { color: `color-mix(in srgb, ${coverBg} 92%, #000)` }),
          }}
        >
          {number}.
        </span>
      )}
      <p
        className='relative whitespace-pre-line font-bold'
        style={{ lineHeight: 1.42, wordBreak: 'keep-all' }}
      >
        {title}
      </p>
      <div
        className='absolute inset-x-0 bottom-0 isolate flex flex-col justify-center gap-0.5 overflow-hidden'
        style={{
          height: '31%',
          padding: '0 22% 0 13%',
          background: belt.bg,
          color: belt.fg,
        }}
      >
        {customBelt?.art && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={customBelt.art}
            alt=''
            className='absolute inset-y-0 right-0 -z-10 h-full w-auto max-w-[70%] object-cover object-right'
            style={{
              maskImage: 'linear-gradient(to right, transparent, #000 40%)',
            }}
          />
        )}
        {/* 배너 띠지는 홈처럼 윗줄=글자만, 아랫줄=테두리 버튼(AboutHero.module.css .beltCustom) */}
        <span className='text-[7px] font-bold tracking-widest opacity-80'>
          {belt.eyebrow}
        </span>
        <span className='whitespace-pre-line text-[10px] font-extrabold leading-tight'>
          {belt.head}
        </span>
        <span
          className={
            isCustomBelt
              ? 'mt-0.5 self-start rounded-full border px-1.5 py-px text-[6px] font-bold'
              : 'text-[7px] opacity-80'
          }
          style={isCustomBelt ? { borderColor: belt.fg } : undefined}
        >
          {belt.foot}
        </span>
      </div>
    </div>
  );
};
