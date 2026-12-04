import { useId } from 'react';

import { CarrotSproutSvg } from './CarrotSvg';

import type { SpecialDrawKind } from '@/entities/daily-sentence';

type IconProps = {
  className?: string;
};

/**
 * 크리스마스에 뽑은 날 — 선물 상자(HJ 2026-12-04 세트 2 v3).
 * 당근 윗부분과 같은 viewBox(0 2 60 44)라 같은 className 크기로 그 자리에 바꿔 끼운다.
 * 평면 단색만 — 그라데이션·그림자 X(HJ 원칙).
 */
export const GiftBoxSvg = ({ className }: IconProps) => (
  <svg aria-hidden='true' viewBox='0 2 60 44' className={className}>
    <rect
      x='9'
      y='6'
      width='19'
      height='15'
      rx='7.5'
      transform='rotate(-28 27 20)'
      fill='#d64554'
    />
    <rect
      x='32'
      y='6'
      width='19'
      height='15'
      rx='7.5'
      transform='rotate(28 33 20)'
      fill='#d64554'
    />
    <rect x='5' y='23' width='50' height='28' rx='7' fill='#2f8f4e' />
    <rect x='25.5' y='23' width='9' height='28' fill='#d64554' />
    <circle cx='30' cy='22' r='6' fill='#b8323f' />
  </svg>
);

/**
 * 그해 1월 첫 뽑기 — 가로 줄 두 개가 파인 원형 해.
 *
 * mask 는 id 로 찾는다. 캘린더·보관함에 해가 여러 개 그려지면 같은 id 가 겹쳐
 * 앞의 mask 만 쓰이므로(문서 전체에서 id 는 하나여야 한다) useId 로 그릴 때마다 고유하게 만든다.
 * useId 값엔 url(#…) 안에서 이스케이프가 필요한 글자가 섞일 수 있어 영숫자만 남긴다.
 */
export const SunRiseSvg = ({ className }: IconProps) => {
  const maskId = `sun-cut-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg aria-hidden='true' viewBox='0 2 60 44' className={className}>
      <mask id={maskId}>
        <rect x='0' y='0' width='60' height='50' fill='#fff' />
        <rect x='0' y='31' width='60' height='3.6' fill='#000' />
        <rect x='0' y='38' width='60' height='3.6' fill='#000' />
      </mask>
      <circle
        cx='30'
        cy='25'
        r='20.5'
        fill='#efa43a'
        mask={`url(#${maskId})`}
      />
    </svg>
  );
};

type SentenceDayIconProps = IconProps & {
  /** 특별한 날이 아니면 undefined → 당근 */
  kind: SpecialDrawKind | undefined;
};

/** 오늘의 문장을 뽑은 날 표시 — 특별한 날은 테마 아이콘, 평소엔 당근 윗부분 */
export const SentenceDayIcon = ({ kind, className }: SentenceDayIconProps) => {
  if (kind === 'christmas') return <GiftBoxSvg className={className} />;
  if (kind === 'year-first') return <SunRiseSvg className={className} />;
  return <CarrotSproutSvg className={className} />;
};
