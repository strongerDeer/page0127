import { WINDOW_VIEW } from '../config/backgrounds';
import { SEASON_WEATHER } from '../model/season';

import type { BackgroundSeason } from '../config/backgrounds';

/**
 * 계절 연출 — 창밖에 날리는 것(벚꽃잎·비·낙엽·눈)과 겨울 전구 장식.
 *
 * 움직임은 SVG 안 CSS 애니메이션이다(자바스크립트 타이머 없이 브라우저가 그린다).
 * 움직임을 줄이도록 설정한 사람(prefers-reduced-motion)에게는 멈춘 그림으로 보인다.
 * 위치는 순번으로 정해(무작위 X) 서버 HTML 과 브라우저 그림이 같다 — hydration 경고가 나지 않는다.
 */
const COUNT = { petal: 16, rain: 34, leaf: 12, snow: 30 } as const;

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

const Particle = ({
  kind,
  i,
}: {
  kind: (typeof SEASON_WEATHER)[BackgroundSeason]['kind'];
  i: number;
}) => {
  const x = WINDOW_VIEW.x + seeded(i, 1) * WINDOW_VIEW.w;
  const delay = -seeded(i, 2) * 10;
  const speed =
    kind === 'rain' ? 0.9 + seeded(i, 3) * 0.4 : 6 + seeded(i, 3) * 6;
  const style = {
    animation: `gl-fall-${kind} ${speed}s linear ${delay}s infinite`,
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
          stroke='#dbe8f5'
          strokeWidth={0.5}
          opacity={0.7}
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
          opacity={0.9}
          style={style}
        />
      );
    case 'petal':
      return (
        <ellipse
          cx={x}
          cy={top}
          rx={1.4}
          ry={0.8}
          fill={seeded(i, 5) > 0.5 ? '#f7c6d3' : '#fbdbe3'}
          style={style}
        />
      );
    case 'leaf':
      return (
        <path
          d={`M${x} ${top} q2 -1.6 3.4 0 q-1.4 1.8 -3.4 0Z`}
          fill={['#d9813f', '#c9612f', '#e3a441'][i % 3]}
          style={style}
        />
      );
  }
};

export const WindowWeather = ({ season }: { season: BackgroundSeason }) => {
  const { kind } = SEASON_WEATHER[season];
  const fall = WINDOW_VIEW.h + 24;
  return (
    <g data-layer='window-weather' data-weather={kind}>
      <style>{`
        @keyframes gl-fall-rain { from { transform: translate(0, 0) } to { transform: translate(-14px, ${fall}px) } }
        @keyframes gl-fall-snow { 0% { transform: translate(0, 0) } 50% { transform: translate(6px, ${fall / 2}px) } 100% { transform: translate(-2px, ${fall}px) } }
        @keyframes gl-fall-petal { 0% { transform: translate(0, 0) rotate(0deg) } 50% { transform: translate(-14px, ${fall / 2}px) rotate(160deg) } 100% { transform: translate(-30px, ${fall}px) rotate(330deg) } }
        @keyframes gl-fall-leaf { 0% { transform: translate(0, 0) rotate(0deg) } 33% { transform: translate(9px, ${fall / 3}px) rotate(120deg) } 66% { transform: translate(-6px, ${(fall * 2) / 3}px) rotate(220deg) } 100% { transform: translate(4px, ${fall}px) rotate(360deg) } }
        [data-layer='window-weather'] * { transform-box: fill-box; transform-origin: center; }
        @media (prefers-reduced-motion: reduce) { [data-layer='window-weather'] * { animation: none !important; } }
      `}</style>
      {Array.from({ length: COUNT[kind] }, (_, i) => (
        <Particle key={i} kind={kind} i={i} />
      ))}
    </g>
  );
};

/**
 * 겨울 전구 장식 — 창 위에 늘어진 전구 줄. 밤·저녁엔 전구가 빛난다.
 * 실내라 방 빛(색 막) 위에 그려서 어두울 때 또렷하다.
 */
const BULB_COLORS = ['#ffd36b', '#ff9b8a', '#9fd6ff', '#b8f0a8'];

export const WinterLights = ({ glow }: { glow: number }) => {
  const left = WINDOW_VIEW.x - 22;
  const right = WINDOW_VIEW.x + WINDOW_VIEW.w + 22;
  const top = WINDOW_VIEW.y - 14;
  const sag = 14;
  const bulbs = 13;
  const point = (t: number) => ({
    x: left + (right - left) * t,
    y: top + sag * 4 * t * (1 - t),
  });
  return (
    <g data-layer='winter-lights'>
      <defs>
        <radialGradient id='gl-bulb-glow'>
          <stop offset='0' stopColor='#fff2c8' stopOpacity={0.9} />
          <stop offset='1' stopColor='#ffd36b' stopOpacity={0} />
        </radialGradient>
      </defs>
      <path
        d={`M${left} ${top} Q${(left + right) / 2} ${top + sag * 2} ${right} ${top}`}
        fill='none'
        stroke='#4b5a4a'
        strokeWidth={0.5}
      />
      {Array.from({ length: bulbs }, (_, i) => {
        const { x, y } = point((i + 0.5) / bulbs);
        const color = BULB_COLORS[i % BULB_COLORS.length];
        return (
          <g key={i}>
            {glow > 0 && (
              <circle
                cx={x}
                cy={y + 2.6}
                r={6}
                fill='url(#gl-bulb-glow)'
                opacity={glow}
                style={{ mixBlendMode: 'screen' }}
              />
            )}
            <rect x={x - 0.5} y={y} width={1} height={1.2} fill='#4b5a4a' />
            <ellipse cx={x} cy={y + 2.6} rx={1.1} ry={1.6} fill={color} />
          </g>
        );
      })}
    </g>
  );
};
