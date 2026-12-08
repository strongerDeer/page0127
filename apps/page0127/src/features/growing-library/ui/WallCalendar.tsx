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

/**
 * 탁상 달력(HJ 12/8 "책장이 커지면 달력이 안 보이니 탁상 달력으로 책장에") — 책장 칸 빈자리에 세우는 삼각 달력.
 * 책장이 3단 이상 자라면 벽걸이 달력 자리가 책장 뒤로 가려져서, 그때부터 이 달력이 책장 소품이 된다.
 * 작아서 날짜 숫자는 빼고, 달 숫자·영어 달 이름·날짜 칸(다 읽은 날은 주황)만 그린다.
 */
export const DESK_CALENDAR = { w: 21, h: 18 } as const;

export const DeskCalendar = ({
  calendar,
  cx,
  bottom,
}: {
  calendar: CalendarMonth;
  cx: number;
  bottom: number;
}) => {
  const { w, h } = DESK_CALENDAR;
  const x = cx - w / 2;
  const y = bottom - h;
  const { year, month, doneDays } = calendar;
  const { firstWeekday, days } = monthShape(year, month);
  const done = new Set(doneDays);
  const headerH = 7;
  const pad = 1.7;
  const cellW = (w - pad * 2) / 7;
  const gridTop = y + headerH + 1.6;
  const cellH = (h - headerH - 1.6 - pad - 1.4) / 6;
  return (
    <g data-layer='desk-calendar' pointerEvents='none'>
      {/* 뒤 받침(삼각 스탠드) — 살짝 보이는 옆면 */}
      <path
        d={`M${x + 1.5} ${bottom} L${x + 3.5} ${y + 1} L${x + w - 3.5} ${y + 1} L${x + w - 1.5} ${bottom} Z`}
        fill='#cdbfa9'
      />
      <ellipse
        cx={cx}
        cy={bottom - 0.2}
        rx={w / 2 + 1}
        ry={1.1}
        fill='#1d3346'
        opacity={0.22}
      />
      {/* 앞 장 */}
      <rect
        x={x}
        y={y + 1.4}
        width={w}
        height={h - 1.4}
        rx={0.6}
        fill='#fffdf8'
      />
      <rect x={x} y={y + 1.4} width={w} height={headerH - 1.4} fill='#e46f4b' />
      {/* 스프링 고리 */}
      {[0.22, 0.4, 0.6, 0.78].map((t) => (
        <rect
          key={t}
          x={x + w * t - 0.4}
          y={y}
          width={0.8}
          height={2.6}
          rx={0.4}
          fill='#6d6a66'
        />
      ))}
      <text
        x={x + 2}
        y={y + headerH - 1.3}
        fontSize={4.6}
        fontWeight={800}
        fill='#fff'
        fontFamily='system-ui, sans-serif'
      >
        {month}
      </text>
      <text
        x={x + w - 2}
        y={y + headerH - 1.6}
        textAnchor='end'
        fontSize={2.9}
        fontWeight={700}
        fill='#fff'
        opacity={0.9}
        fontFamily='system-ui, sans-serif'
      >
        {MONTH_NAMES[month - 1]}
      </text>
      {Array.from({ length: days }, (_, i) => {
        const day = i + 1;
        const index = firstWeekday + i;
        const isDone = done.has(day);
        return (
          <rect
            key={day}
            x={x + pad + cellW * (index % 7) + 0.35}
            y={gridTop + cellH * Math.floor(index / 7) + 0.3}
            width={cellW - 0.7}
            height={cellH - 0.6}
            rx={isDone ? cellW / 2 : 0.2}
            fill={isDone ? '#f08a4b' : '#d9d3c8'}
            opacity={isDone ? 1 : 0.7}
          />
        );
      })}
    </g>
  );
};
