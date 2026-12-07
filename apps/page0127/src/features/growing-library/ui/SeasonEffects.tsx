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
const COUNT = { petal: 16, rain: 34, leaf: 12, snow: 30, firefly: 14 } as const;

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

const Particle = ({ kind, i }: { kind: WindowWeatherKind; i: number }) => {
  const x = WINDOW_VIEW.x + seeded(i, 1) * WINDOW_VIEW.w;
  const delay = -seeded(i, 2) * 10;
  const speed =
    kind === 'rain' ? 0.9 + seeded(i, 3) * 0.4 : 6 + seeded(i, 3) * 6;
  const style = {
    animation: `gl-fall-${kind} ${speed}s linear ${delay}s infinite`,
  };
  const top = WINDOW_VIEW.y - 12;
  switch (kind) {
    case 'firefly': {
      // 반딧불 — 떨어지지 않고 창밖 아래쪽 덤불 위를 천천히 떠다니며 깜빡인다
      const fy = WINDOW_VIEW.y + WINDOW_VIEW.h * (0.55 + seeded(i, 8) * 0.4);
      return (
        <circle
          cx={x}
          cy={fy}
          r={1.5 + seeded(i, 4) * 0.9}
          fill='#fbf6b0'
          style={{
            animation: `gl-firefly ${5 + seeded(i, 3) * 5}s ease-in-out ${delay}s infinite`,
            filter: 'drop-shadow(0 0 2.5px #fff38a) drop-shadow(0 0 1px #fff)',
          }}
        />
      );
    }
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
  dark = false,
}: {
  season: BackgroundSeason;
  /** 여름 장마철 — 비 + 흐린 창밖 */
  rainy?: boolean;
  /** 저녁·밤 — 반딧불은 이때만 보인다 */
  dark?: boolean;
}) => {
  const kind = weatherKind(season, rainy);
  if (kind === 'firefly' && !dark) return null;
  const fall = WINDOW_VIEW.h + 24;
  return (
    <g data-layer='window-weather' data-weather={kind} className='gl-season-in'>
      <style>{`
        @keyframes gl-firefly { 0% { transform: translate(0, 0); opacity: 0.2 } 25% { opacity: 1 } 50% { transform: translate(7px, -9px); opacity: 0.35 } 75% { opacity: 0.9 } 100% { transform: translate(0, 0); opacity: 0.2 } }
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
      {kind === 'firefly' ? (
        // 반딧불은 스스로 빛나서 흐리게 하지 않는다
        <g>
          {Array.from({ length: COUNT[kind] }, (_, i) => (
            <Particle key={i} kind={kind} i={i} />
          ))}
        </g>
      ) : (
        <>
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
        </>
      )}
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
    <g data-layer='winter-lights' className='gl-season-in'>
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

/**
 * 계절 소품(HJ C안, 2026-12-07) — 방 안에서도 계절이 한눈에 보이게, 오른쪽 앞 바닥에 계절마다 다른 소품을 둔다.
 * 고양이가 다니지 않는 오른쪽 앞 빈 바닥이다(12/8 HJ "비율 고려해서 배치" — 왼쪽은 고양이집·고양이와 겹쳤다).
 * 재미나이·GPT 그림이 오기 전까지 코드로 그린 임시 그림이다. 모두 "바닥 가운데 (cx, bottom)" 기준.
 */
const SEASON_PROP_SPOT = { cx: 462, bottom: 905 } as const;

const SpringBranches = ({ cx, bottom }: { cx: number; bottom: number }) => (
  <g data-season-prop='spring'>
    <ellipse
      cx={cx}
      cy={bottom - 0.6}
      rx={13}
      ry={2.4}
      fill='#2c3e55'
      opacity={0.2}
    />
    <path
      d={`M${cx - 8} ${bottom - 22} Q${cx - 11} ${bottom - 8} ${cx - 6} ${bottom} H${cx + 6} Q${cx + 11} ${bottom - 8} ${cx + 8} ${bottom - 22} Z`}
      fill='#f1ece4'
      stroke='#d6ccbf'
      strokeWidth={0.4}
    />
    <path
      d={`M${cx - 2} ${bottom - 22} Q${cx - 14} ${bottom - 48} ${cx - 22} ${bottom - 66} M${cx} ${bottom - 22} Q${cx + 4} ${bottom - 52} ${cx + 2} ${bottom - 74} M${cx + 2} ${bottom - 22} Q${cx + 16} ${bottom - 42} ${cx + 24} ${bottom - 58}`}
      fill='none'
      stroke='#7a5b45'
      strokeWidth={1}
    />
    {[
      [-22, -66],
      [-18, -58],
      [-12, -48],
      [-8, -40],
      [2, -74],
      [3, -64],
      [1, -54],
      [4, -44],
      [24, -58],
      [19, -50],
      [13, -42],
      [-15, -62],
      [8, -68],
    ].map(([dx, dy], i) => (
      <circle
        key={i}
        cx={cx + dx}
        cy={bottom + dy}
        r={2.6 + (i % 3) * 0.5}
        fill={i % 2 ? '#f8c9d6' : '#fbdde5'}
      />
    ))}
  </g>
);

const SummerFan = ({ cx, bottom }: { cx: number; bottom: number }) => (
  <g data-season-prop='summer'>
    <ellipse
      cx={cx}
      cy={bottom - 0.6}
      rx={12}
      ry={2.2}
      fill='#2c3e55'
      opacity={0.2}
    />
    <ellipse
      cx={cx}
      cy={bottom - 2}
      rx={10}
      ry={2.6}
      fill='#e9eef2'
      stroke='#c9d3db'
      strokeWidth={0.4}
    />
    <rect x={cx - 1.1} y={bottom - 38} width={2.2} height={36} fill='#d7dee4' />
    <circle
      cx={cx}
      cy={bottom - 50}
      r={15}
      fill='#f4f7f9'
      stroke='#c9d3db'
      strokeWidth={0.6}
    />
    <circle
      cx={cx}
      cy={bottom - 50}
      r={13.5}
      fill='none'
      stroke='#d7dee4'
      strokeWidth={0.4}
    />
    {[0, 120, 240].map((angle) => (
      <ellipse
        key={angle}
        cx={cx}
        cy={bottom - 57}
        rx={3.4}
        ry={7}
        fill='#9fd0e8'
        opacity={0.85}
        transform={`rotate(${angle} ${cx} ${bottom - 50})`}
      />
    ))}
    <circle cx={cx} cy={bottom - 50} r={2.2} fill='#7fb8d6' />
  </g>
);

const AutumnBasket = ({ cx, bottom }: { cx: number; bottom: number }) => (
  <g data-season-prop='autumn'>
    <ellipse
      cx={cx}
      cy={bottom - 0.6}
      rx={16}
      ry={2.6}
      fill='#2c3e55'
      opacity={0.2}
    />
    {/* 담요를 걸친 바구니 */}
    <path
      d={`M${cx - 14} ${bottom - 18} H${cx + 14} L${cx + 12} ${bottom} H${cx - 12} Z`}
      fill='#c9a36f'
    />
    <path
      d={`M${cx - 13} ${bottom - 12} H${cx + 13} M${cx - 12.5} ${bottom - 6} H${cx + 12.5}`}
      stroke='#a9824f'
      strokeWidth={0.6}
    />
    <path
      d={`M${cx - 15} ${bottom - 20} Q${cx - 4} ${bottom - 27} ${cx + 15} ${bottom - 20} L${cx + 13} ${bottom - 9} Q${cx + 8} ${bottom - 16} ${cx + 3} ${bottom - 15} L${cx - 15} ${bottom - 17} Z`}
      fill='#d9744a'
    />
    <path
      d={`M${cx - 12} ${bottom - 21} V${bottom - 17} M${cx - 6} ${bottom - 22.5} V${bottom - 16.5} M${cx} ${bottom - 23} V${bottom - 16} M${cx + 6} ${bottom - 22.5} V${bottom - 15.5}`}
      stroke='#f0c9a0'
      strokeWidth={0.6}
    />
    {/* 바닥에 떨어진 낙엽 */}
    {[
      [30, -2, 20, '#d9813f'],
      [48, 6, -30, '#c9612f'],
      [-26, 8, 60, '#e3a441'],
      [70, 18, 10, '#d9813f'],
      [110, 4, -50, '#e3a441'],
    ].map(([dx, dy, r, color], i) => (
      <path
        key={i}
        d={`M${cx - Number(dx)} ${bottom + Number(dy)} q2.6 -2 4.4 0 q-1.8 2.2 -4.4 0Z`}
        fill={String(color)}
        transform={`rotate(${r} ${cx - Number(dx) + 2} ${bottom + Number(dy)})`}
      />
    ))}
  </g>
);

const WinterTree = ({ cx, bottom }: { cx: number; bottom: number }) => (
  <g data-season-prop='winter'>
    <ellipse
      cx={cx}
      cy={bottom - 0.6}
      rx={14}
      ry={2.4}
      fill='#2c3e55'
      opacity={0.2}
    />
    <path
      d={`M${cx - 7} ${bottom - 10} H${cx + 7} L${cx + 6} ${bottom} H${cx - 6} Z`}
      fill='#c79a63'
    />
    <rect x={cx - 1.6} y={bottom - 14} width={3.2} height={5} fill='#7a5b45' />
    {[
      [0, 30, 13],
      [10, 24, 11],
      [20, 18, 8.5],
      [29, 12, 6],
    ].map(([lift, half, h], i) => (
      <path
        key={i}
        d={`M${cx - half / 2 - 4} ${bottom - 13 - lift} L${cx} ${bottom - 13 - lift - h - 6} L${cx + half / 2 + 4} ${bottom - 13 - lift} Z`}
        fill={i % 2 ? '#4f8a5f' : '#5d9a6c'}
      />
    ))}
    <path
      d={`M${cx} ${bottom - 69} l1.4 2.9 3.1 .4 -2.3 2.1 .6 3.1 -2.8 -1.5 -2.8 1.5 .6 -3.1 -2.3 -2.1 3.1 -.4Z`}
      fill='#f6d36b'
    />
    {[
      [-10, -18, '#e2675b'],
      [8, -22, '#f6d36b'],
      [-4, -32, '#9fd6ff'],
      [6, -40, '#e2675b'],
      [-6, -48, '#f6d36b'],
      [2, -56, '#9fd6ff'],
    ].map(([dx, dy, color], i) => (
      <circle
        key={i}
        cx={cx + Number(dx)}
        cy={bottom + Number(dy)}
        r={1.5}
        fill={String(color)}
      />
    ))}
  </g>
);

/**
 * 실제 크기에 맞춰 키운다(HJ 12/8 "너무 쪼그맣다"). 앉은 사람(머리~발 약 170, 약 1.25m)을 기준으로
 * 앞 바닥은 1m ≈ 150 쯤: 트리 약 1.4m, 스탠드 선풍기 약 1.1m, 꽃가지 화병 약 0.8m, 담요 바구니 약 0.45m.
 * 그림은 작은 판(높이 27~78)에 그리고 발밑 기준으로 키운다.
 */
const SEASON_PROP_SCALE: Record<BackgroundSeason, number> = {
  spring: 1.6,
  summer: 2.5,
  autumn: 2.4,
  winter: 2.9,
};

const SEASON_PROPS = {
  spring: SpringBranches,
  summer: SummerFan,
  autumn: AutumnBasket,
  winter: WinterTree,
} as const;

export const SeasonProp = ({ season }: { season: BackgroundSeason }) => {
  const { cx, bottom } = SEASON_PROP_SPOT;
  const Prop = SEASON_PROPS[season];
  return (
    <g
      key={season}
      className='gl-season-in'
      transform={`translate(${cx} ${bottom}) scale(${SEASON_PROP_SCALE[season]}) translate(${-cx} ${-bottom})`}
    >
      <Prop cx={cx} bottom={bottom} />
    </g>
  );
};

/**
 * 겨울엔 의자 등받이에 담요(HJ, 2026-12-08) — 트리와 함께 겨울 소품 두 개.
 * 아바타 그림의 등받이 윗살에 맞춰, 아바타 위치(x·y·w)를 기준으로 놓는다.
 */
export const ChairBlanket = ({
  x,
  y,
  w,
}: {
  x: number;
  y: number;
  w: number;
}) => {
  const rail = y + 101;
  const l = x + w / 2 - 6;
  const r = l + 40;
  const outline = `M${l} ${rail + 1} Q${l + 1} ${rail - 4.5} ${l + 8} ${rail - 4.5} H${r - 8} Q${r - 1} ${rail - 4.5} ${r} ${rail + 1} C${r + 1} ${rail + 14} ${r + 2} ${rail + 26} ${r + 1} ${rail + 37} Q${r - 4} ${rail + 34} ${r - 8} ${rail + 38} Q${r - 13} ${rail + 33} ${r - 18} ${rail + 37} Q${r - 21} ${rail + 26} ${l + 9} ${rail + 18} Q${l + 2} ${rail + 13} ${l} ${rail + 1} Z`;
  return (
    <g
      data-season-prop='winter-blanket'
      className='gl-season-in'
      pointerEvents='none'
    >
      <defs>
        <clipPath id='gl-blanket-clip'>
          <path d={outline} />
        </clipPath>
        <linearGradient id='gl-blanket-shade' x1='0' y1='0' x2='1' y2='0'>
          <stop offset='0' stopColor='#000' stopOpacity={0.22} />
          <stop offset='0.35' stopColor='#000' stopOpacity={0} />
          <stop offset='0.7' stopColor='#000' stopOpacity={0.08} />
          <stop offset='1' stopColor='#000' stopOpacity={0.25} />
        </linearGradient>
      </defs>
      <ellipse
        cx={(l + r) / 2 + 2}
        cy={rail + 39}
        rx={16}
        ry={1.6}
        fill='#2c3e55'
        opacity={0.12}
      />
      <g clipPath='url(#gl-blanket-clip)'>
        <rect x={l - 2} y={rail - 6} width={46} height={48} fill='#c9534b' />
        {[5, 13, 21, 29, 37].map((d) => (
          <rect
            key={`v${d}`}
            x={l + d}
            y={rail - 6}
            width={2.2}
            height={48}
            fill='#f3e6d4'
            opacity={0.75}
          />
        ))}
        {[3, 12, 21, 30].map((d) => (
          <rect
            key={`h${d}`}
            x={l - 2}
            y={rail + d}
            width={46}
            height={1.8}
            fill='#f3e6d4'
            opacity={0.6}
          />
        ))}
        <rect
          x={l - 2}
          y={rail - 6}
          width={46}
          height={48}
          fill='url(#gl-blanket-shade)'
        />
        {/* 등받이 윗살에 걸쳐 둥글게 접힌 자리 */}
        <path
          d={`M${l} ${rail - 1} Q${(l + r) / 2} ${rail - 7} ${r} ${rail - 1}`}
          stroke='#fff'
          strokeWidth={1.6}
          fill='none'
          opacity={0.28}
        />
        <path
          d={`M${l} ${rail + 4} Q${(l + r) / 2} ${rail + 7} ${r} ${rail + 4}`}
          stroke='#5e211e'
          strokeWidth={2}
          fill='none'
          opacity={0.28}
        />
        {/* 늘어진 주름 */}
        <path
          d={`M${l + 16} ${rail + 8} Q${l + 18} ${rail + 20} ${l + 22} ${rail + 34} M${l + 28} ${rail + 7} Q${l + 30} ${rail + 22} ${l + 31} ${rail + 36}`}
          stroke='#5e211e'
          strokeWidth={1.3}
          fill='none'
          opacity={0.22}
        />
      </g>
      {/* 술 장식 */}
      {[r - 17, r - 12, r - 7, r - 2].map((tx, i) => (
        <path
          key={i}
          d={`M${tx} ${rail + 36.5 - (i % 2) * 2} v3`}
          stroke='#f3e6d4'
          strokeWidth={0.8}
          strokeLinecap='round'
        />
      ))}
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
  viewX,
  viewW,
  height,
}: {
  season: BackgroundSeason;
  rainy?: boolean;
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
        opacity: tint.opacity,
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
