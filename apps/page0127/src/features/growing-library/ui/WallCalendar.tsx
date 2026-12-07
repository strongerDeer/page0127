import { type CalendarMonth, monthShape } from '../model/calendar';

/**
 * 벽걸이 달력(HJ 12/8) — 창 왼쪽 크림색 벽에 못으로 건 종이 달력.
 * 책을 다 읽은 날엔 주황 도장, 오늘은 파란 동그라미. 방 빛(색 막)보다 먼저 그려 밤엔 함께 어두워진다.
 */
const CALENDAR = { x: 104, y: 334, w: 54, h: 72 } as const;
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

export const WallCalendar = ({ calendar }: { calendar: CalendarMonth }) => {
  const { x, y, w, h } = CALENDAR;
  const { year, month, today, doneDays } = calendar;
  const { firstWeekday, days } = monthShape(year, month);
  const headerH = 22;
  const pad = 3.5;
  const cellW = (w - pad * 2) / 7;
  const gridTop = y + headerH + 7;
  const cellH = (h - headerH - 9 - pad) / 6;
  const done = new Set(doneDays);
  const cell = (day: number) => {
    const index = firstWeekday + day - 1;
    return {
      cx: x + pad + cellW * (index % 7) + cellW / 2,
      cy: gridTop + cellH * Math.floor(index / 7) + cellH / 2,
    };
  };
  return (
    <g data-layer='wall-calendar' pointerEvents='none'>
      <circle cx={x + w / 2} cy={y - 7} r={1.2} fill='#b8a58c' />
      <path
        d={`M${x + 14} ${y + 1} L${x + w / 2} ${y - 7} L${x + w - 14} ${y + 1}`}
        fill='none'
        stroke='#8a7660'
        strokeWidth={0.5}
      />
      <rect
        x={x + 1.2}
        y={y + 2}
        width={w}
        height={h}
        fill='#2c3e55'
        opacity={0.16}
      />
      {/* 뒤로 넘긴 지난달 장 */}
      <rect x={x + 0.8} y={y + 0.6} width={w} height={h} fill='#efe8dc' />
      <rect x={x} y={y} width={w} height={h} fill='#fffdf8' />
      {/* 위쪽 머리 */}
      <rect x={x} y={y} width={w} height={headerH} fill='#e9e1d3' />
      {[x + 12, x + w - 12].map((rx) => (
        <g key={rx}>
          <rect
            x={rx - 1}
            y={y - 2.4}
            width={2}
            height={5}
            rx={1}
            fill='#9b9488'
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
    </g>
  );
};
