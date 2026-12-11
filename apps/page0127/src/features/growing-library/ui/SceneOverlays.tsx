import { useId } from 'react';

/**
 * 1년 돌려보기 달 표시(HJ 12/8) — 공유 카드와 같은 모양으로, 바닥 쪽 어두운 띠에
 * "○○님의 서재"를 크게, 그 아래 그달·권수를 둔다. 오른쪽 아래(공유 카드의 "올해의 책" 자리)엔
 * 그달 다 읽은 책 표지를 겹쳐 세운다. 영상으로 저장해도 누구 서재인지, 무슨 책을 읽었는지 남는다.
 */
const CARD_FONT =
  "Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
const COVER = { w: 56, h: 84, step: 16, max: 3 } as const;

export const ReadingGoalCard = ({
  x,
  bottom,
  standing,
  target,
  completed,
  onOpen,
}: {
  x: number;
  bottom: number;
  standing: boolean;
  target: number;
  completed: number;
  onOpen?: () => void;
}) => {
  const id = useId();
  const wood = `${id}-goal-wood`;
  const paper = `${id}-goal-paper`;
  const shadow = `${id}-goal-shadow`;
  const progress = Math.min(completed / target, 1);
  const label = `올해 독서 목표 ${target}권 · ${completed}권 완독`;
  return (
    <g
      data-prop='reading-goal'
      transform={`translate(${x} ${bottom})`}
      role={onOpen ? 'button' : 'img'}
      tabIndex={onOpen ? 0 : undefined}
      aria-label={label}
      aria-haspopup={onOpen ? 'dialog' : undefined}
      pointerEvents={onOpen ? 'all' : 'none'}
      onClick={onOpen}
      onKeyDown={
        onOpen &&
        ((event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          if (!event.repeat) onOpen();
        })
      }
      className={
        onOpen ? 'group/goal cursor-pointer outline-hidden' : undefined
      }
    >
      <title>{label}</title>
      <defs>
        <linearGradient id={wood} x2='0' y2='1'>
          <stop stopColor='#e8cfaa' />
          <stop offset='0.4' stopColor='#ba936b' />
          <stop offset='1' stopColor='#96734f' />
        </linearGradient>
        <linearGradient id={paper} x2='0' y2='1'>
          <stop stopColor='#fff8e9' />
          <stop offset='1' stopColor='#efe2ca' />
        </linearGradient>
        <filter id={shadow} colorInterpolationFilters='sRGB'>
          <feDropShadow
            dx={0.65}
            dy={1.05}
            stdDeviation={0.75}
            floodColor='#42301d'
            floodOpacity={0.3}
          />
        </filter>
      </defs>
      {standing && (
        <ellipse
          cx={16}
          cy={0.15}
          rx={16.2}
          ry={1.15}
          fill='#5e4734'
          opacity={0.31}
        />
      )}
      {!standing && (
        <g>
          <path
            d='M12 -27L16 -30.8L20 -27'
            fill='none'
            stroke='#7c6147'
            strokeWidth={0.44}
            strokeLinecap='round'
          />
          <circle
            cx={16.12}
            cy={-30.58}
            r={0.97}
            fill='#604831'
            opacity={0.4}
          />
          <circle cx={16} cy={-30.8} r={0.73} fill='#caab80' />
          <circle cx={15.8} cy={-31} r={0.2} fill='#ffefcc' />
        </g>
      )}
      <g filter={`url(#${shadow})`}>
        <rect
          x={0.5}
          y={-27}
          width={31}
          height={24}
          rx={1.75}
          fill={`url(#${wood})`}
          stroke='#9f7a53'
          strokeWidth={0.4}
        />
        <rect
          x={1.75}
          y={-25.8}
          width={28.5}
          height={21.55}
          rx={0.8}
          fill={`url(#${paper})`}
          stroke='#7e603f'
          strokeOpacity={0.31}
          strokeWidth={0.32}
        />
        <path
          d='M2.8 -26.5H29'
          stroke='#fff0d0'
          strokeWidth={0.38}
          strokeLinecap='round'
          opacity={0.77}
        />
        {standing && (
          <rect
            x={0.35}
            y={-3.6}
            width={31.3}
            height={3.15}
            rx={0.95}
            fill={`url(#${wood})`}
            stroke='#99704c'
            strokeWidth={0.35}
          />
        )}
      </g>
      <g
        fontFamily={CARD_FONT}
        textAnchor='middle'
        fill='#36466a'
        aria-hidden='true'
      >
        <text x={16} y={-19.1} fontSize={4.3} fontWeight={650}>
          올해의 목표
        </text>
        <text x={16} y={-9.8} fontSize={8.2} fontWeight={750}>
          {target}권
        </text>
      </g>
      <rect x={5} y={-7} width={22} height={1.25} rx={0.6} fill='#d8c7ad' />
      <rect
        x={5}
        y={-7}
        width={22 * progress}
        height={1.25}
        rx={0.6}
        fill='#537da8'
      />
      {onOpen && (
        <rect
          x={-3}
          y={-30}
          width={38}
          height={33}
          rx={2}
          fill='transparent'
          className='stroke-transparent group-focus-visible/goal:stroke-white'
        />
      )}
    </g>
  );
};

const ReplayHeader = ({ children }: { children: React.ReactNode }) => (
  <g>
    <defs>
      <linearGradient id='gl-replay-header' x1='0' y1='0' x2='0' y2='1'>
        <stop stopColor='#182439' stopOpacity={0.68} />
        <stop offset='1' stopColor='#182439' stopOpacity={0} />
      </linearGradient>
    </defs>
    <rect width={540} height={76} fill='url(#gl-replay-header)' />
    {children}
  </g>
);

export const TimelapseBadge = ({
  owner,
  label,
  month,
  count,
  note,
  covers = [],
}: {
  owner: string;
  /** "2026년 4월" */
  label: string;
  month: number;
  count: number;
  /** "이번 달 +3권", "책장이 늘었어요!" */
  note?: string;
  /** 그달 다 읽은 책 표지 주소 */
  covers?: string[];
}) => {
  const shown = covers.slice(0, COVER.max);
  const more = covers.length - shown.length;
  // 표지는 오른쪽 끝(524)에 맞춰, 앞 장이 오른쪽 위로 오게 겹친다
  const right = 524;
  const top = 838;
  const firstX = right - COVER.w - (shown.length - 1) * COVER.step;
  return (
    <g
      data-layer='timelapse-badge'
      className='gl-season-in'
      fontFamily={CARD_FONT}
    >
      <defs>
        <linearGradient id='gl-timelapse-band' x1='0' y1='0' x2='0' y2='1'>
          <stop stopColor='#141c30' stopOpacity={0} />
          <stop offset='.35' stopColor='#141c30' stopOpacity={0.55} />
          <stop offset='1' stopColor='#141c30' stopOpacity={0.82} />
        </linearGradient>
      </defs>
      <ReplayHeader>
        <g
          data-replay-month={month}
          aria-label={month ? `${month}월` : '재생 시작'}
        >
          {Array.from({ length: 12 }, (_, index) => {
            const step = index + 1;
            const x = 182 + index * 15;
            return (
              <g key={step}>
                <rect
                  x={x}
                  y={25}
                  width={11}
                  height={4}
                  rx={2}
                  fill={step <= month ? '#ffd98a' : '#fff'}
                  opacity={step === month ? 1 : step < month ? 0.65 : 0.23}
                />
                {step === month && (
                  <text
                    x={x + 5.5}
                    y={42}
                    textAnchor='middle'
                    fill='#ffd98a'
                    fontSize={10}
                  >
                    {step}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </ReplayHeader>
      <text
        x={20}
        y={36}
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize={15}
        fontWeight={700}
        fill='#fff'
        opacity={0.8}
      >
        page0127.
      </text>
      <rect
        x={0}
        y={780}
        width={540}
        height={180}
        fill='url(#gl-timelapse-band)'
      />
      <text
        x={24}
        y={872}
        fontSize={27}
        fontWeight={800}
        fill='#fff'
        letterSpacing={-0.5}
      >
        {`${owner}님의 서재`}
      </text>
      <text x={24} y={900} fontSize={14} fill='#fff' opacity={0.88}>
        {`${label} · 지금까지 ${count}권 다 읽음`}
      </text>
      {note && (
        <text
          key={note + label}
          className='gl-season-in'
          x={24}
          y={922}
          fontSize={13}
          fontWeight={700}
          fill='#ffd98a'
        >
          {note}
        </text>
      )}
      {shown.length > 0 && (
        <g key={label} className='gl-season-in' data-layer='timelapse-covers'>
          <text
            x={right - (COVER.w + (shown.length - 1) * COVER.step) / 2}
            y={top - 10}
            textAnchor='middle'
            fontSize={10.5}
            fontWeight={700}
            fill='#fff'
            opacity={0.9}
          >
            이번 달 읽은 책
          </text>
          {shown.map((src, i) => {
            const x = firstX + i * COVER.step;
            const y = top + (shown.length - 1 - i) * 4;
            return (
              <g key={`${src}-${i}`}>
                <rect
                  x={x + 1.5}
                  y={y + 2}
                  width={COVER.w}
                  height={COVER.h}
                  rx={2}
                  fill='#000'
                  opacity={0.3}
                />
                <rect
                  x={x - 2}
                  y={y - 2}
                  width={COVER.w + 4}
                  height={COVER.h + 4}
                  rx={2}
                  fill='#fff'
                />
                <image
                  href={src}
                  x={x}
                  y={y}
                  width={COVER.w}
                  height={COVER.h}
                  preserveAspectRatio='xMidYMid slice'
                />
              </g>
            );
          })}
          {more > 0 && (
            <g>
              <circle cx={right - 2} cy={top + 2} r={11} fill='#ffd98a' />
              <text
                x={right - 2}
                y={top + 6}
                textAnchor='middle'
                fontSize={11}
                fontWeight={800}
                fill='#2d3b52'
              >
                {`+${more}`}
              </text>
            </g>
          )}
        </g>
      )}
    </g>
  );
};

/**
 * 한 해 결산(HJ 12/8) — 돌려보기 마지막 컷(12월 밤). 달 표시와 같은 자리·같은 띠에
 * "○○님의 2026년"과 올해 숫자를, 오른쪽 아래엔 올해의 책 표지 한 권을 둔다.
 * 띠는 달 표시와 똑같이 그려서 바뀌는 순간 글자만 서서히 바뀌어 보인다.
 */
export const YearRecap = ({
  owner,
  year,
  totalCount,
  bestMonth,
  bestMonthCount,
  yearBook,
  yearBookReview,
  shelfFrom,
  shelfTo,
  newProps = [],
  startCount,
}: {
  owner: string;
  year: number;
  yearCount: number;
  totalCount: number;
  bestMonth: number | null;
  bestMonthCount: number;
  yearBook: { title: string; cover: string | null } | null;
  yearBookReview?: string | null;
  /** 1월 1일과 12월의 선반 칸 수 */
  shelfFrom: number;
  shelfTo: number;
  /** 올해 새로 생긴 소품 이름 */
  newProps?: string[];
  /** 1월 1일에 꽂혀 있던 책 수 */
  startCount: number;
}) => {
  const box = { x: 456, y: 826, w: 64, h: 94 };
  const props =
    newProps.length > 4
      ? `${newProps.slice(0, 4).join('·')} 외 ${newProps.length - 4}개`
      : newProps.join('·');
  const title =
    yearBook && yearBook.title.length > 12
      ? `${yearBook.title.slice(0, 11)}…`
      : yearBook?.title;
  const review = Array.from(yearBookReview?.trim().replace(/\s+/g, ' ') ?? '');
  const quote =
    review.length > 30 ? `${review.slice(0, 29).join('')}…` : review.join('');
  return (
    <g data-layer='year-recap' fontFamily={CARD_FONT}>
      <defs>
        <linearGradient id='gl-recap-band' x1='0' y1='0' x2='0' y2='1'>
          <stop stopColor='#141c30' stopOpacity={0} />
          <stop offset='.35' stopColor='#141c30' stopOpacity={0.55} />
          <stop offset='1' stopColor='#141c30' stopOpacity={0.82} />
        </linearGradient>
      </defs>
      <ReplayHeader>
        <text
          data-replay-year-heading
          x={270}
          y={40}
          textAnchor='middle'
          fill='#ffd98a'
          fontSize={quote ? 13 : 25}
          fontWeight={700}
          fontFamily="Georgia, 'Times New Roman', serif"
        >
          {quote ? `“${quote}”` : year}
        </text>
      </ReplayHeader>
      <text
        x={20}
        y={36}
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize={15}
        fontWeight={700}
        fill='#fff'
        opacity={0.8}
      >
        page0127.
      </text>
      <rect x={0} y={720} width={540} height={240} fill='url(#gl-recap-band)' />
      <g className='gl-season-in'>
        <text x={24} y={790} fontSize={13} fontWeight={700} fill='#ffd98a'>
          {`${year} 한 해 결산`}
        </text>
        <text
          x={24}
          y={822}
          fontSize={27}
          fontWeight={800}
          fill='#fff'
          letterSpacing={-0.5}
        >
          {`${owner}님의 ${year}년`}
        </text>
        <text x={24} y={850} fontSize={14} fill='#fff' opacity={0.92}>
          {`책 ${startCount}권 → ${totalCount}권 `}
          <tspan fontWeight={800} fill='#ffd98a'>
            {`+${totalCount - startCount}권`}
          </tspan>
          {' 늘었어요'}
        </text>
        {bestMonth !== null && (
          <text x={24} y={872} fontSize={13} fill='#fff' opacity={0.75}>
            {`가장 많이 읽은 달 ${bestMonth}월(${bestMonthCount}권)`}
          </text>
        )}
        <line
          x1={24}
          x2={424}
          y1={888}
          y2={888}
          stroke='#fff'
          strokeOpacity={0.18}
        />
        <text x={24} y={910} fontSize={13} fill='#fff' opacity={0.92}>
          <tspan fontWeight={700} fill='#ffd98a'>
            책장
          </tspan>
          {shelfFrom === shelfTo
            ? `  ${shelfTo}단 그대로`
            : `  ${shelfFrom}단 → ${shelfTo}단 (+${shelfTo - shelfFrom}단)`}
        </text>
        <text x={24} y={932} fontSize={13} fill='#fff' opacity={0.92}>
          <tspan fontWeight={700} fill='#ffd98a'>
            새 소품
          </tspan>
          {props ? `  ${props}` : '  올해는 없어요'}
        </text>
        {yearBook && (
          <g data-layer='recap-year-book'>
            <text
              x={box.x + box.w / 2}
              y={box.y - 9}
              textAnchor='middle'
              fontSize={11}
              fontWeight={700}
              fill='#fff'
              opacity={0.92}
            >
              올해의 책
            </text>
            <rect
              x={box.x + 1.5}
              y={box.y + 2}
              width={box.w}
              height={box.h}
              rx={2}
              fill='#000'
              opacity={0.3}
            />
            <rect
              x={box.x - 2}
              y={box.y - 2}
              width={box.w + 4}
              height={box.h + 4}
              rx={2}
              fill='#fff'
            />
            {yearBook.cover ? (
              <image
                href={yearBook.cover}
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                preserveAspectRatio='xMidYMid slice'
              />
            ) : (
              <rect
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                fill='#5b6f9a'
              />
            )}
            <text
              x={box.x + box.w / 2}
              y={box.y + box.h + 16}
              textAnchor='middle'
              fontSize={10.5}
              fill='#fff'
              opacity={0.85}
            >
              {title}
            </text>
          </g>
        )}
      </g>
    </g>
  );
};
