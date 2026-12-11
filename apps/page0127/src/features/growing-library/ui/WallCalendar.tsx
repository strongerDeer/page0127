import { useId } from 'react';

import { CarrotSvg } from '@/features/daily-sentence/ui/CarrotSvg';

import { type CalendarMonth, monthShape } from '../model/calendar';

/**
 * 벽걸이 달력(HJ 12/8) — 창 왼쪽 크림색 벽에 못으로 건 종이 달력.
 * 책을 다 읽은 날엔 주황 도장, 오늘은 파란 동그라미. 방 빛(색 막)보다 먼저 그려 밤엔 함께 어두워진다.
 */
const CALENDAR = { x: 104, y: 334, w: 54, h: 72 } as const;
const WALL_CARROT_WIDTH = 15.2;
const DESK_CARROT_WIDTH = 8;
const SENTENCE_MARK = '#2f8f4e';
const MONTH_NAMES = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

type CalendarProps = {
  calendar: CalendarMonth;
  onOpen?: () => void;
};

const carrotTop = (paperTop: number, width: number) => paperTop - width * 0.78;

// 메인 책갈피처럼 앞면 뒤에 그려 잎과 주황색 어깨만 종이 위로 내민다.
const CalendarCarrot = ({
  right,
  top,
  width,
}: {
  right: number;
  top: number;
  width: number;
}) => (
  <CarrotSvg
    x={right - width * 1.16}
    y={carrotTop(top, width)}
    width={width}
    height={(width * 98) / 60}
  />
);

const CalendarShortcut = ({
  x,
  y,
  w,
  h,
  carrotWidth,
  hasSentence,
  onOpen,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  carrotWidth: number;
  hasSentence?: boolean;
  onOpen: () => void;
}) => {
  const title = hasSentence ? '오늘의 문장 보기' : '오늘의 문장 뽑기';
  const top = carrotTop(y, carrotWidth) - 1;

  return (
    <g
      role='button'
      tabIndex={0}
      aria-label={title}
      aria-haspopup='dialog'
      className='group/calendar cursor-pointer outline-hidden'
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.repeat || (event.key !== 'Enter' && event.key !== ' '))
          return;
        event.preventDefault();
        onOpen();
      }}
    >
      <title>{title}</title>
      <rect
        x={x - 2}
        y={top}
        width={w + 4}
        height={y + h - top + 2}
        rx={2}
        fill='transparent'
        pointerEvents='all'
        className='stroke-transparent stroke-1 group-focus-visible/calendar:stroke-[#345c96]'
      />
    </g>
  );
};

export const WallCalendar = ({
  calendar,
  onOpen,
  besideBookcase,
}: CalendarProps & { besideBookcase?: boolean }) => {
  const id = useId();
  const shadow = `${id}-wall-calendar-shadow`;
  const paper = `${id}-wall-calendar-paper`;
  const header = `${id}-wall-calendar-header`;
  const { y, w, h } = CALENDAR;
  const x = besideBookcase ? 5 : CALENDAR.x;
  const { year, month, today, doneDays } = calendar;
  const { firstWeekday, days } = monthShape(year, month);
  const headerH = 22;
  const pad = 3.5;
  const cellW = (w - pad * 2) / 7;
  const gridTop = y + headerH + 7;
  const cellH = (h - headerH - 9 - pad) / 6;
  const done = new Set(doneDays);
  const sentenceDays = new Set(calendar.sentenceDays);
  const cell = (day: number) => {
    const index = firstWeekday + day - 1;
    return {
      cx: x + pad + cellW * (index % 7) + cellW / 2,
      cy: gridTop + cellH * Math.floor(index / 7) + cellH / 2,
    };
  };
  return (
    <g data-layer='wall-calendar' pointerEvents='none'>
      <defs>
        <filter id={shadow} colorInterpolationFilters='sRGB'>
          <feDropShadow
            dx={0.9}
            dy={1.3}
            stdDeviation={1.1}
            floodColor='#453021'
            floodOpacity={0.25}
          />
        </filter>
        <linearGradient id={paper} x2='0' y2='1'>
          <stop stopColor='#fffdf5' />
          <stop offset='1' stopColor='#f1e8d8' />
        </linearGradient>
        <linearGradient id={header} x2='0' y2='1'>
          <stop stopColor='#f3e5cb' />
          <stop offset='1' stopColor='#dccaad' />
        </linearGradient>
      </defs>
      <path
        d={`M${x + 12} ${y + 0.9} Q${x + w * 0.41} ${y - 5} ${x + w / 2} ${y - 7} Q${x + w * 0.59} ${y - 5} ${x + w - 12} ${y + 0.9}`}
        fill='none'
        stroke='#7d6957'
        strokeWidth={0.59}
        strokeLinecap='round'
      />
      <circle
        cx={x + w / 2 + 0.25}
        cy={y - 6.65}
        r={1.25}
        fill='#544233'
        opacity={0.44}
      />
      <circle cx={x + w / 2} cy={y - 7.1} r={0.9} fill='#c9a878' />
      <circle cx={x + w / 2 - 0.22} cy={y - 7.37} r={0.28} fill='#fff0d5' />
      {onOpen && (
        <CalendarCarrot right={x + w} top={y} width={WALL_CARROT_WIDTH} />
      )}
      <g filter={`url(#${shadow})`}>
        <rect
          x={x + 0.5}
          y={y + 0.9}
          width={w}
          height={h}
          rx={0.55}
          fill='#d8c7ad'
        />
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={0.55}
          fill={`url(#${paper})`}
        />
      </g>
      <rect
        x={x}
        y={y}
        width={w}
        height={headerH}
        rx={0.55}
        fill={`url(#${header})`}
      />
      <path
        d={`M${x + 1} ${y + headerH - 0.3}H${x + w - 1}`}
        stroke='#ae9373'
        strokeOpacity={0.33}
        strokeWidth={0.36}
      />
      <path
        d={`M${x + 1} ${y + h - 0.6}H${x + w - 1}`}
        stroke='#fff9ed'
        strokeOpacity={0.9}
        strokeWidth={0.35}
      />
      {[x + 12, x + w - 12].map((rx) => (
        <g key={rx}>
          <path
            d={`M${rx + 0.35} ${y - 1.5}v3.6`}
            stroke='#524538'
            strokeWidth={1.9}
            strokeLinecap='round'
            opacity={0.26}
          />
          <path
            d={`M${rx} ${y - 1.6}v3.5`}
            stroke='#a38967'
            strokeWidth={1.65}
            strokeLinecap='round'
          />
          <path
            d={`M${rx - 0.3} ${y - 1.55}v2.1`}
            stroke='#f5ddaf'
            strokeWidth={0.45}
            strokeLinecap='round'
          />
        </g>
      ))}
      <text
        x={x + 5}
        y={y + 17}
        fontSize={14}
        fontWeight={700}
        fill='#33475f'
        fontFamily='system-ui, sans-serif'
      >
        {month}
      </text>
      <text
        x={x + w - 5}
        y={y + 10.5}
        fontSize={5}
        fontWeight={700}
        textAnchor='end'
        fill='#7a8696'
        fontFamily='system-ui, sans-serif'
        letterSpacing={0.4}
      >
        {MONTH_NAMES[month - 1]}
      </text>
      <text
        x={x + w - 5}
        y={y + 17}
        fontSize={4.2}
        textAnchor='end'
        fill='#9aa3ae'
        fontFamily='system-ui, sans-serif'
      >
        {year}
      </text>
      {/* 요일 머리 — 일요일은 빨강 */}
      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, i) => (
        <text
          key={i}
          x={x + pad + cellW * i + cellW / 2}
          y={y + headerH + 5}
          fontSize={3.2}
          textAnchor='middle'
          fill={i === 0 ? '#d0675b' : '#9aa3ae'}
          fontFamily='system-ui, sans-serif'
        >
          {label}
        </text>
      ))}
      {Array.from({ length: days }, (_, i) => i + 1).map((day) => {
        const { cx, cy } = cell(day);
        return (
          <g key={day}>
            {done.has(day) && (
              // 다 읽은 날 도장
              <circle cx={cx} cy={cy} r={2.9} fill='#f08a4b' opacity={0.85} />
            )}
            {today === day && (
              <circle
                cx={cx}
                cy={cy}
                r={3.1}
                fill='none'
                stroke='#4c7fd6'
                strokeWidth={0.6}
              />
            )}
            {sentenceDays.has(day) && (
              <circle
                cx={cx + 2.7}
                cy={cy - 2.4}
                r={1.15}
                fill={SENTENCE_MARK}
                data-sentence-day={day}
              />
            )}
            <text
              x={cx}
              y={cy + 1.2}
              fontSize={3.3}
              textAnchor='middle'
              fill={
                done.has(day)
                  ? '#fff'
                  : (firstWeekday + day - 1) % 7 === 0
                    ? '#d0675b'
                    : '#56606c'
              }
              fontWeight={done.has(day) ? 700 : 400}
              fontFamily='system-ui, sans-serif'
            >
              {day}
            </text>
          </g>
        );
      })}
      {onOpen && (
        <CalendarShortcut
          x={x}
          y={y}
          w={w}
          h={h}
          carrotWidth={WALL_CARROT_WIDTH}
          hasSentence={today !== null && sentenceDays.has(today)}
          onOpen={onOpen}
        />
      )}
    </g>
  );
};

/**
 * 탁상 달력(HJ 12/8 "책장이 커지면 달력이 안 보이니 탁상 달력으로 책장에") — 책장 칸 빈자리에 세우는 삼각 달력.
 * 책장이 3단 이상 자라면 벽걸이 달력 자리가 책장 뒤로 가려져서, 그때부터 이 달력이 책장 소품이 된다.
 * 작아서 날짜 숫자는 빼고, 달 숫자·영어 달 이름·날짜 칸(다 읽은 날은 주황)만 그린다.
 */
export const DESK_CALENDAR = { w: 23.5, h: 21 } as const;

export const DeskCalendar = ({
  calendar,
  onOpen,
  cx,
  bottom,
  scale,
}: CalendarProps & {
  cx: number;
  bottom: number;
  scale: number;
}) => {
  const frontClipId = useId();
  const { w, h } = DESK_CALENDAR;
  const x = -w / 2;
  const y = -h;
  const paperTop = y + 2.15;
  const paperTextureStart = 0.225;
  const paperImageHeight = -paperTop / (1 - paperTextureStart);
  const { year, month, today, doneDays } = calendar;
  const { firstWeekday, days } = monthShape(year, month);
  const done = new Set(doneDays);
  const sentenceDays = new Set(calendar.sentenceDays);
  const gridInset = 2.6;
  const gridOffset = 9.15;
  const cellW = (w - gridInset * 2) / 7;
  const cellH = (h - gridOffset - 2.5) / 6;
  const labelInset = 3.9;
  const labelBaseline = y + 7.5;
  return (
    <g
      data-layer='desk-calendar'
      pointerEvents='none'
      transform={`translate(${cx} ${bottom}) scale(${scale})`}
    >
      <defs>
        <clipPath id={frontClipId} clipPathUnits='objectBoundingBox'>
          <path d={`M.073 ${paperTextureStart}H.927L.936 1H.064Z`} />
        </clipPath>
      </defs>
      <ellipse
        cx={0}
        cy={-0.2}
        rx={w * 0.47}
        ry={1.05}
        fill='#1d3346'
        opacity={0.2}
      />
      {onOpen && (
        <CalendarCarrot right={x + w} top={y} width={DESK_CARROT_WIDTH} />
      )}
      <image
        href='/images/library-preview/props/desk-calendar-body-v2.webp'
        x={x}
        y={-paperImageHeight}
        width={w}
        height={paperImageHeight}
        preserveAspectRatio='none'
        clipPath={`url(#${frontClipId})`}
      />
      {[-0.27, -0.09, 0.09, 0.27].map((position) => (
        <g key={position} transform={`translate(${w * position} ${paperTop})`}>
          <rect
            x={-0.42}
            y={-1.35}
            width={0.84}
            height={2.56}
            rx={0.42}
            fill='none'
            stroke='#756a59'
            strokeWidth={0.29}
          />
          <path
            d='M-.23-.88V.72'
            stroke='#c7bca8'
            strokeLinecap='round'
            strokeWidth={0.15}
          />
        </g>
      ))}
      <text
        x={x + labelInset}
        y={labelBaseline}
        fontSize={3.5}
        fontWeight={750}
        fill='#70472e'
        fontFamily='system-ui, sans-serif'
      >
        {month}
      </text>
      <text
        x={x + w - labelInset}
        y={labelBaseline}
        textAnchor='end'
        fontSize={2.1}
        fontWeight={700}
        letterSpacing={0.15}
        fill='#80573d'
        fontFamily='system-ui, sans-serif'
      >
        {MONTH_NAMES[month - 1]}
      </text>
      <line
        x1={x + labelInset}
        x2={x + w - labelInset}
        y1={y + 8.4}
        y2={y + 8.4}
        stroke='#b68b66'
        strokeOpacity={0.52}
        strokeWidth={0.15}
      />
      {Array.from({ length: days }, (_, i) => {
        const day = i + 1;
        const index = firstWeekday + i;
        const isDone = done.has(day);
        const isSentenceDay = sentenceDays.has(day);
        return (
          <rect
            key={day}
            x={x + gridInset + cellW * (index % 7) + 0.35}
            y={y + gridOffset + cellH * Math.floor(index / 7) + 0.25}
            width={cellW - 0.7}
            height={cellH - 0.5}
            rx={isDone ? cellW / 2 : 0.2}
            fill={
              isDone ? '#f08a4b' : isSentenceDay ? SENTENCE_MARK : '#d9d3c8'
            }
            opacity={isDone || isSentenceDay ? 1 : 0.7}
            stroke={isSentenceDay ? SENTENCE_MARK : undefined}
            strokeWidth={isSentenceDay ? 0.35 : undefined}
            data-sentence-day={isSentenceDay ? day : undefined}
          />
        );
      })}
      {onOpen && (
        <CalendarShortcut
          x={x}
          y={y}
          w={w}
          h={h}
          carrotWidth={DESK_CARROT_WIDTH}
          hasSentence={today !== null && sentenceDays.has(today)}
          onOpen={onOpen}
        />
      )}
    </g>
  );
};
