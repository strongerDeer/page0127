import { useId } from 'react';

import { WINDOW_VIEW } from '../config/backgrounds';
import { weatherKind, type WindowWeatherKind } from '../model/season';

import type { BackgroundSeason } from '../config/backgrounds';

/**
 * 계절 연출 — 창밖에 날리는 것(벚꽃잎·비·낙엽·눈)과 겨울 전구 장식.
 *
 * 움직임은 SVG 안 CSS 애니메이션이다(자바스크립트 타이머 없이 브라우저가 그린다).
 * 움직임을 줄이도록 설정한 사람(prefers-reduced-motion)에게는 멈춘 그림으로 보인다.
 * 위치는 순번으로 정해(무작위 X) 서버 HTML 과 브라우저 그림이 같다 — hydration 경고가 나지 않는다.
 */
const COUNT = { petal: 16, rain: 34, leaf: 12, snow: 30 } as const;
type ParticleKind = Exclude<WindowWeatherKind, 'clear'>;

/**
 * 0~1 사이 고정 난수(순번 i, 종류 k) — 매번 같은 값.
 * Math.sin 은 기기마다 끝자리가 다를 수 있어서 정수 해시로 만든다(서버 HTML 과 소수점까지 같아야 한다).
 */
const seeded = (i: number, k: number) => {
  let h = (i * 374761393 + k * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) % 1000) / 1000;
};

const leafPath = (x: number, y: number, k: number) =>
  `M${x} ${y} q${2 * k} ${-1.6 * k} ${3.4 * k} 0 q${-1.4 * k} ${1.8 * k} ${-3.4 * k} 0Z`;

const Particle = ({ kind, i }: { kind: ParticleKind; i: number }) => {
  const x = WINDOW_VIEW.x + seeded(i, 1) * WINDOW_VIEW.w;
  const delay = -seeded(i, 2) * 10;
  const speed =
    kind === 'rain' ? 0.9 + seeded(i, 3) * 0.4 : 6 + seeded(i, 3) * 6;
  const style = {
    animation: `gl-fall-${kind} ${speed}s linear ${delay}s infinite`,
    // 움직임을 줄이면 애니메이션 대신 창 안의 고정 위치에 보인다.
    transform: `translateY(${16 + seeded(i, 9) * (WINDOW_VIEW.h - 8)}px)`,
  };
  const top = WINDOW_VIEW.y - 12;
  switch (kind) {
    case 'rain':
      return (
        <line
          x1={x}
          y1={top}
          x2={x - 1.6}
          y2={top + 9}
          stroke='#e3ecf6'
          strokeWidth={0.6}
          opacity={0.6}
          style={style}
        />
      );
    case 'snow':
      return (
        <circle
          cx={x}
          cy={top}
          r={0.8 + seeded(i, 4) * 1.1}
          fill='#fff'
          opacity={0.55 + seeded(i, 6) * 0.25}
          style={style}
        />
      );
    case 'petal':
      return (
        <ellipse
          cx={x}
          cy={top}
          rx={1.4 * (0.7 + seeded(i, 7) * 0.6)}
          ry={0.8 * (0.7 + seeded(i, 7) * 0.6)}
          fill={seeded(i, 5) > 0.5 ? '#f7c6d3' : '#fbdbe3'}
          opacity={0.75}
          style={style}
        />
      );
    case 'leaf':
      return (
        <path
          // 낙엽 크기는 제각각(HJ 12/8) — 0.6~1.8배
          d={leafPath(x, top, 0.6 + seeded(i, 7) * 1.2)}
          fill={['#d9813f', '#c9612f', '#e3a441'][i % 3]}
          opacity={0.8}
          style={style}
        />
      );
  }
};

export const WindowWeather = ({
  season,
  rainy = false,
}: {
  season: BackgroundSeason;
  /** 여름 장마철 — 비 + 흐린 창밖 */
  rainy?: boolean;
}) => {
  const kind = weatherKind(season, rainy);
  if (kind === 'clear') return null;
  const fall = WINDOW_VIEW.h + 24;
  return (
    <g data-layer='window-weather' data-weather={kind} className='gl-season-in'>
      <style>{`
        @keyframes gl-fall-rain { from { transform: translate(0, 0) } to { transform: translate(-14px, ${fall}px) } }
        @keyframes gl-fall-snow { 0% { transform: translate(0, 0) } 50% { transform: translate(6px, ${fall / 2}px) } 100% { transform: translate(-2px, ${fall}px) } }
        @keyframes gl-fall-petal { 0% { transform: translate(0, 0) rotate(0deg) } 50% { transform: translate(-14px, ${fall / 2}px) rotate(160deg) } 100% { transform: translate(-30px, ${fall}px) rotate(330deg) } }
        @keyframes gl-fall-leaf { 0% { transform: translate(0, 0) rotate(0deg) } 33% { transform: translate(9px, ${fall / 3}px) rotate(120deg) } 66% { transform: translate(-6px, ${(fall * 2) / 3}px) rotate(220deg) } 100% { transform: translate(4px, ${fall}px) rotate(360deg) } }
        [data-layer='window-weather'] * { transform-box: fill-box; transform-origin: center; }
        @media (prefers-reduced-motion: reduce) { [data-layer='window-weather'] * { animation: none !important; } }
      `}</style>
      {/*
        유리 너머라 또렷하지 않게(HJ 12/8 "너무 선명해, 뿌옇게") — 멀리 것(짝수)은 더 흐리게,
        가까운 것(홀수)은 살짝만 흐리게 해서 깊이감도 낸다.
      */}
      <defs>
        <filter
          id='gl-weather-far'
          x='-200%'
          y='-200%'
          width='500%'
          height='500%'
        >
          <feGaussianBlur stdDeviation={0.75} />
        </filter>
        <filter
          id='gl-weather-near'
          x='-200%'
          y='-200%'
          width='500%'
          height='500%'
        >
          <feGaussianBlur stdDeviation={0.4} />
        </filter>
      </defs>
      <g filter='url(#gl-weather-far)' opacity={0.8}>
        {Array.from({ length: COUNT[kind] }, (_, i) => i)
          .filter((i) => i % 2 === 0)
          .map((i) => (
            <Particle key={i} kind={kind} i={i} />
          ))}
      </g>
      <g filter='url(#gl-weather-near)'>
        {Array.from({ length: COUNT[kind] }, (_, i) => i)
          .filter((i) => i % 2 === 1)
          .map((i) => (
            <Particle key={i} kind={kind} i={i} />
          ))}
      </g>
    </g>
  );
};

// 바다 원화의 창 좌표에서 능선과 물가보다 살짝 안쪽을 따라간다.
const SEA_ISLAND_INTERIOR =
  'M208 448 C211 447.1 214 446.6 218 446.3 ' +
  'C223 445.8 229 445.4 233 445.3 C239 444 247 442.5 253 442 ' +
  'C260 441.7 263 443.1 269 443.1 C276 443 281 440.8 287 439.5 ' +
  'C291 438.2 295 439.6 300 441.5 C307 444.2 312 445 317 445.1 ' +
  'C322 445 327 445.9 332 447 L332 448.5 H208 Z';

const SEA_ISLAND_COLOR = {
  spring: { crest: '#8eae91', slope: '#52939d' },
  summer: { crest: '#498974', slope: '#2c7176' },
  autumn: { crest: '#c59a75', slope: '#9c7f70' },
  winter: { crest: '#d1e2ee', slope: '#9bb8cf' },
} satisfies Record<BackgroundSeason, { crest: string; slope: string }>;

export const SeaIslandSeason = ({ season }: { season: BackgroundSeason }) => {
  const gradient = useId();
  const { crest, slope } = SEA_ISLAND_COLOR[season];

  return (
    <g data-layer='sea-island-season' data-season={season} aria-hidden='true'>
      <defs>
        <linearGradient id={gradient} gradientUnits='userSpaceOnUse' x1={0} x2={0} y1={438} y2={448.5}>
          <stop offset={0} stopColor={crest} stopOpacity={0.65} />
          <stop offset={0.48} stopColor={crest} stopOpacity={0.52} />
          <stop offset={0.74} stopColor={slope} stopOpacity={0.48} />
          <stop offset={1} stopColor={slope} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={SEA_ISLAND_INTERIOR} fill={`url(#${gradient})`} />
    </g>
  );
};

/**
 * 장마철 창밖(HJ 12/8 "비 온다면 우중충해야") — 맑은 창밖 그림 위에 회색 구름 막을 덮어
 * 하늘을 흐리게, 색을 가라앉힌다. 흐린 날 그림을 받으면 이 막 대신 그 그림을 쓴다.
 */
export const RainyWindowHaze = () => (
  <g data-layer='rainy-haze' className='gl-season-in' pointerEvents='none'>
    <defs>
      <linearGradient id='gl-rain-sky' x1='0' y1='0' x2='0' y2='1'>
        <stop offset='0' stopColor='#69727f' stopOpacity={0.85} />
        <stop offset='0.55' stopColor='#7a838f' stopOpacity={0.6} />
        <stop offset='1' stopColor='#8a929e' stopOpacity={0.35} />
      </linearGradient>
    </defs>
    <rect
      x={WINDOW_VIEW.x}
      y={WINDOW_VIEW.y}
      width={WINDOW_VIEW.w}
      height={WINDOW_VIEW.h}
      fill='url(#gl-rain-sky)'
      style={{ mixBlendMode: 'multiply' }}
    />
    <rect
      x={WINDOW_VIEW.x}
      y={WINDOW_VIEW.y}
      width={WINDOW_VIEW.w}
      height={WINDOW_VIEW.h}
      fill='#c3cad3'
      opacity={0.28}
    />
  </g>
);

/**
 * 겨울 전구 장식 — 창 위에 늘어진 전구 줄. 밤·저녁엔 전구가 빛난다.
 * 실내라 방 빛(색 막) 위에 그려서 어두울 때 또렷하다.
 */
export const WinterLights = ({ glow }: { glow: number }) => {
  const lampId = useId();
  const left = WINDOW_VIEW.x - 11;
  const right = WINDOW_VIEW.x + WINDOW_VIEW.w + 11;
  const top = WINDOW_VIEW.y - 12;
  const sag = 7;
  const bulbs = 9;
  const point = (t: number) => ({
    x: left + (right - left) * t,
    y: top + sag * 4 * t * (1 - t),
  });
  return (
    <g
      data-layer='winter-lights'
      className='gl-season-in'
      pointerEvents='none'
      aria-hidden='true'
    >
      <defs>
        <radialGradient id={`${lampId}-glow`}>
          <stop stopColor='#fff2c9' stopOpacity={0.72} />
          <stop offset='.43' stopColor='#ffcc7c' stopOpacity={0.33} />
          <stop offset='1' stopColor='#edac64' stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${lampId}-glass`} cx='.37' cy='.32' r='.75'>
          <stop stopColor={glow ? '#fffdf0' : '#fff1d6'} />
          <stop offset='.55' stopColor={glow ? '#ffe3a1' : '#ddc7a8'} />
          <stop offset='1' stopColor='#ac7d54' />
        </radialGradient>
      </defs>
      <path
        d={`M${left} ${top} Q${(left + right) / 2} ${top + sag * 2} ${right} ${top}`}
        fill='none'
        stroke='#827369'
        strokeWidth={0.45}
        opacity={0.78}
      />
      {Array.from({ length: bulbs }, (_, i) => {
        const { x, y } = point((i + 0.5) / bulbs);
        const light = glow * (0.63 + seeded(i, 6) * 0.34);
        return (
          <g
            key={i}
            data-window-bulb=''
            transform={`translate(${x} ${y}) rotate(${(seeded(i, 4) - 0.5) * 16})`}
          >
            <g opacity={light} style={{ mixBlendMode: 'screen' }}>
              <ellipse
                cy={1.1}
                rx={5.7}
                ry={3.9}
                fill={`url(#${lampId}-glow)`}
                opacity={0.64}
              />
              <circle cy={2.75} r={4.5} fill={`url(#${lampId}-glow)`} />
            </g>
            <rect
              x={-0.73}
              y={-0.08}
              width={1.46}
              height={1.57}
              rx={0.35}
              fill='#735e4a'
            />
            <path
              d='M-.64 1.38C-1.02 1.68-1.31 2.08-1.24 2.75C-1.16 3.63-.58 4.34 0 4.45C.58 4.34 1.16 3.63 1.24 2.75C1.31 2.08 1.02 1.68.64 1.38Z'
              fill={`url(#${lampId}-glass)`}
            />
            <path
              d='M-.68 1.98Q-1.02 2.47-.78 2.91'
              stroke='#fffcf2'
              strokeWidth={0.24}
              fill='none'
              opacity={0.82}
            />
            <path
              d='M-.41 2.7Q0 3.25.41 2.7'
              stroke={glow ? '#fffbed' : '#ae7852'}
              strokeWidth={0.21}
              fill='none'
            />
          </g>
        );
      })}
    </g>
  );
};

/**
 * 계절 빛(HJ C안) — 방 전체에 아주 옅은 계절 색을 얹는다. 시간대 빛 위에 soft-light 로 섞어
 * 밝기는 거의 그대로 두고 색 기운만 바꾼다(봄 분홍·여름 밝음·가을 주황·겨울 푸름).
 */
const SEASON_TINT: Record<
  BackgroundSeason,
  { color: string; opacity: number }
> = {
  spring: { color: '#ff9fc0', opacity: 0.45 },
  summer: { color: '#fff0a0', opacity: 0.4 },
  autumn: { color: '#ff8a3d', opacity: 0.5 },
  winter: { color: '#8fb4ff', opacity: 0.5 },
};

/** 장마철 빛 — 해가 없어 방 전체가 회색빛으로 가라앉는다 */
const RAINY_TINT = { color: '#8e99aa', opacity: 0.6 };

export const SeasonTint = ({
  season,
  rainy = false,
  strength = 1,
  viewX,
  viewW,
  height,
}: {
  season: BackgroundSeason;
  rainy?: boolean;
  strength?: number;
  viewX: number;
  viewW: number;
  height: number;
}) => {
  const tint = season === 'summer' && rainy ? RAINY_TINT : SEASON_TINT[season];
  return (
    <rect
      data-layer='season-tint'
      x={viewX}
      y={0}
      width={viewW}
      height={height}
      style={{
        fill: tint.color,
        opacity: tint.opacity * strength,
        mixBlendMode: 'soft-light',
        // 계절이 바뀌면 빛 색이 서서히 넘어간다
        transition: 'fill 1.2s ease, opacity 1.2s ease',
      }}
    />
  );
};

/**
 * 새해 창문 글씨(HJ, 2026-12-08) — 창 유리 위쪽에 흰 마커로 적은 "Happy New Year 2027".
 * 손글씨 글꼴은 기기에 있는 것을 쓴다(웹 글꼴은 이미지 저장 때 따라가지 않는다).
 * 쪽지(유리 아래쪽)와 겹치지 않게 유리 위 1/3 에만 쓴다.
 */
const MARKER_FONT =
  "'Bradley Hand', 'Segoe Print', 'Chalkboard SE', 'Comic Sans MS', cursive";

export const NewYearWriting = ({ year }: { year: number }) => {
  // 창은 가운데 창살로 두 장이 나뉜다 — 글씨가 창살에 잘리지 않게 유리마다 따로 쓴다
  const mid = WINDOW_VIEW.x + WINDOW_VIEW.w / 2;
  const left = mid - 33;
  const right = mid + 32;
  const top = WINDOW_VIEW.y;
  const star = (x: number, y: number, r: number) =>
    `M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`;
  return (
    <g
      data-layer='new-year-writing'
      className='gl-season-in'
      fill='#fff'
      stroke='#fff'
      strokeLinejoin='round'
      fontWeight={700}
      textAnchor='middle'
      opacity={0.92}
      style={{ fontFamily: MARKER_FONT }}
      pointerEvents='none'
    >
      <g transform={`rotate(-6 ${left} ${top + 55})`}>
        <text x={left} y={top + 42} fontSize={14} strokeWidth={0.45}>
          Happy
        </text>
        <text x={left - 1} y={top + 70} fontSize={18} strokeWidth={0.6}>
          {year}
        </text>
      </g>
      <g transform={`rotate(-4 ${right} ${top + 50})`}>
        <text x={right} y={top + 40} fontSize={14} strokeWidth={0.45}>
          New
        </text>
        <text x={right + 2} y={top + 58} fontSize={14} strokeWidth={0.45}>
          Year
        </text>
        <path
          d={`M${right - 18} ${top + 65} Q${right} ${top + 69} ${right + 20} ${top + 63}`}
          fill='none'
          strokeWidth={1.2}
          strokeLinecap='round'
        />
      </g>
      <path d={star(left - 18, top + 22, 3.5)} strokeWidth={0.4} />
      <path d={star(right + 20, top + 28, 3)} strokeWidth={0.4} />
      <path d={star(right - 16, top + 80, 2.5)} strokeWidth={0.4} />
      <path d={star(left + 19, top + 84, 2.2)} strokeWidth={0.4} />
    </g>
  );
};
