import { useId } from 'react';

/** 돌려보기 화면과 저장 영상에 공통으로 쓰는 SVG 텍스트. */
const CARD_FONT =
  "Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
const COVER = { w: 56, h: 84, step: 16, max: 3 } as const;

export const ReadingGoalCard = ({
  center,
  bottom,
  target,
  completed,
  onOpen,
}: {
  center: number;
  bottom: number;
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
      transform={`translate(${center - 16} ${bottom})`}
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
          height={32}
          rx={2}
          fill='transparent'
          className='stroke-transparent group-focus-visible/goal:stroke-white'
        />
      )}
    </g>
  );
};

const ReplayHeader = ({ children }: { children?: React.ReactNode }) => (
  <g>
    <defs>
      <linearGradient id='gl-replay-header' x1='0' y1='0' x2='0' y2='1'>
        <stop stopColor='#182439' stopOpacity={0.68} />
        <stop offset='1' stopColor='#182439' stopOpacity={0} />
      </linearGradient>
    </defs>
    <rect width={540} height={76} fill='url(#gl-replay-header)' />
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
    {children}
  </g>
);

export const TimelapseBadge = ({
  month,
  covers = [],
}: {
  month: number;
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
        <g data-replay-month={month} aria-label={`${month}월`}>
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
              </g>
            );
          })}
        </g>
      </ReplayHeader>
      <rect
        x={0}
        y={780}
        width={540}
        height={180}
        fill='url(#gl-timelapse-band)'
      />
      <text x={24} y={903} fontSize={37} fontWeight={800} fill='#fff'>
        {`${month}월`}
      </text>
      {shown.length > 0 && (
        <g key={month} className='gl-season-in' data-layer='timelapse-covers'>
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

const RecapProfile = ({
  name,
  photo,
}: {
  name: string;
  photo: string | null;
}) => {
  const clip = useId();
  const characters = Array.from(name);
  const label =
    characters.length > 20 ? `${characters.slice(0, 19).join('')}…` : name;

  return (
    <g data-layer='recap-profile' aria-label={`${name}님의 프로필`}>
      <clipPath id={clip}>
        <circle cx={39} cy={801} r={15} />
      </clipPath>
      <g clipPath={`url(#${clip})`} aria-hidden='true'>
        <circle cx={39} cy={801} r={15} fill='#354967' />
        <circle cx={39} cy={798} r={4} fill='#e3eaf6' />
        <ellipse cx={39} cy={810} rx={7.5} ry={6.5} fill='#e3eaf6' />
        {photo && (
          <image
            href={photo}
            x={24}
            y={786}
            width={30}
            height={30}
            preserveAspectRatio='xMidYMid slice'
          />
        )}
      </g>
      <circle
        cx={39}
        cy={801}
        r={15}
        fill='none'
        stroke='#fff'
        strokeOpacity={0.48}
      />
      <text x={64} y={807} fontSize={18} fontWeight={700} fill='#fff'>
        {label}
      </text>
    </g>
  );
};

/** 마지막 밤 장면에는 서재 주인과 한 해 독서 기록을 남긴다. */
export const YearRecap = ({
  yearCount,
  bestMonth,
  bestMonthCount,
  yearBook,
  showSummary,
  profile,
}: {
  yearCount: number;
  bestMonth: number | null;
  bestMonthCount: number;
  yearBook: { title: string; cover: string | null } | null;
  showSummary: boolean;
  profile?: { name: string; photo: string | null };
}) => {
  const box = { x: 456, y: 826, w: 64, h: 94 };
  const title =
    yearBook && yearBook.title.length > 12
      ? `${yearBook.title.slice(0, 11)}…`
      : yearBook?.title;
  return (
    <g
      data-layer={showSummary ? 'year-recap' : 'replay-outro'}
      fontFamily={CARD_FONT}
    >
      <defs>
        <linearGradient id='gl-recap-band' x1='0' y1='0' x2='0' y2='1'>
          <stop stopColor='#141c30' stopOpacity={0} />
          <stop offset='.35' stopColor='#141c30' stopOpacity={0.55} />
          <stop offset='1' stopColor='#141c30' stopOpacity={0.82} />
        </linearGradient>
      </defs>
      <ReplayHeader />
      <rect x={0} y={740} width={540} height={220} fill='url(#gl-recap-band)' />
      {showSummary && (
        <g className='gl-season-in'>
          {profile && <RecapProfile {...profile} />}
          <text x={24} y={842} fontSize={16} fontWeight={700} fill='#fff'>
            한 해 결산
          </text>
          {yearCount > 0 && (
            <text
              x={24}
              y={895}
              fontSize={48}
              fontWeight={800}
              fill='#ffd98a'
              letterSpacing={-1}
            >
              {`+${yearCount}권`}
            </text>
          )}
          {bestMonth !== null && (
            <text x={24} y={925} fontSize={17} fill='#fff' opacity={0.9}>
              {`가장 많이 읽은 달 ${bestMonth}월 · ${bestMonthCount}권`}
            </text>
          )}
          {yearBook?.cover && (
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
              <image
                href={yearBook.cover}
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                preserveAspectRatio='xMidYMid slice'
              />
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
      )}
    </g>
  );
};
