import { type ReactNode, useId } from 'react';

import {
  INTRO_TITLE_FADE_MS,
  INTRO_TITLE_FADE_START,
  RECAP_REVEAL,
  REPLAY_GREETING_FADE_MS,
  type ReplayBook,
  type replayHighlights,
  type replayReflection,
} from '../model/timelapse';
import { PrivateBookLock } from './PrivateBookLock';
import { NewYearWriting } from './SeasonEffects';

/** 돌려보기 화면과 저장 영상에 공통으로 쓰는 SVG 텍스트. */
const CARD_FONT =
  "Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
const SUMMARY_LEFT = 39;
const SUMMARY_RIGHT = 495;
const MONTHLY_COVER = { width: 68 * 0.8, height: 99 * 0.8 };
const YEAR_COVER = { width: 56 * 0.8, height: 84 * 0.8 };
const PROFILE_CENTER = 785;

type SummaryBook = Pick<ReplayBook, 'title' | 'cover'> &
  Partial<Pick<ReplayBook, 'color' | 'masked'>>;

type ReplayProfile = { name: string; photo: string | null; message?: string | null };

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

const ReplayHeader = ({ children }: { children?: ReactNode }) => (
  <g>
    <defs>
      <linearGradient id='gl-replay-header' x1='0' y1='0' x2='0' y2='1'>
        <stop stopColor='#182439' stopOpacity={0.68} />
        <stop offset='1' stopColor='#182439' stopOpacity={0} />
      </linearGradient>
    </defs>
    <rect width={540} height={76} fill='url(#gl-replay-header)' />
    <image
      href='/brand/page0127-replay-wordmark.svg'
      aria-label='page0127.'
      x={20}
      y={23}
      width={75}
      height={16}
      opacity={0.93}
    />
    {children}
  </g>
);

const ReplayBase = () => {
  const band = useId();
  return (
    <>
      <defs>
        <linearGradient id={band} x2='0' y2='1'>
          <stop stopColor='#192439' stopOpacity={0} />
          <stop offset={0.3} stopColor='#192439' stopOpacity={0.89} />
          <stop offset={1} stopColor='#192439' stopOpacity={0.99} />
        </linearGradient>
      </defs>
      <rect data-replay-floor-fade='' y={660} width={540} height={300} fill={`url(#${band})`} />
    </>
  );
};

export const ReplayIntro = ({ year, sceneTransform, existingCount }: {
  year: number;
  sceneTransform?: string;
  existingCount: number;
}) => (
  <g data-layer='replay-intro' fontFamily={CARD_FONT} textAnchor='middle'>
    <ReplayHeader />
    <ReplayBase />
    <g data-replay-intro-title='' fontFamily={CARD_FONT} textAnchor='middle'>
      <text x={270} y={803} fill='#ffdb93' fontSize={20} fontWeight={700}
        letterSpacing={3}>
        {year}
      </text>
      <text x={270} y={850} fill='#fff' fontSize={34} fontWeight={800}>
        나의 독서 기록
      </text>
      <path d='M253 873 H287' stroke='#ffdb93' strokeOpacity={0.75} />
      {existingCount > 0 && (
        <text data-replay-scene-caption='' x={270} y={903} fill='#e1e9f4' fontSize={16}>
          지난해까지 서재에 꽂힌 책 {existingCount.toLocaleString('ko-KR')}권
        </text>
      )}
    </g>
    <style>{`
      @keyframes gl-intro-title-out { to { opacity: 0; } }
      .gl-replay-transition [data-replay-intro-title] { visibility: hidden; }
      @keyframes gl-replay-greeting-in {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @media (prefers-reduced-motion: no-preference) {
        [data-replay-intro-title] {
          animation: gl-intro-title-out ${INTRO_TITLE_FADE_MS}ms linear ${INTRO_TITLE_FADE_START}ms forwards;
        }
        .gl-replay-greeting { animation: gl-replay-greeting-in ${REPLAY_GREETING_FADE_MS}ms linear both; }
      }
    `}</style>
    <g transform={sceneTransform} data-replay-greeting='' className='gl-replay-greeting'
      style={{ filter: 'drop-shadow(0 0.6px 0.9px rgba(10, 40, 80, 0.65))' }}>
      <NewYearWriting year={year} replay />
    </g>
  </g>
);

const titleLines = (title: string) => {
  const maxWidth = 4.8;
  const width = (text: string) =>
    Array.from(text).reduce(
      (total, char) => total + (/^[\u0020-\u007e]$/.test(char) ? 0.55 : 1),
      0
    );
  const ellipsize = (text: string) => {
    if (width(text) <= maxWidth) return text;
    let prefix = '';
    for (const char of text) {
      if (width(`${prefix}${char}…`) > maxWidth) break;
      prefix += char;
    }
    return `${prefix.trimEnd()}…`;
  };
  if (width(title) <= maxWidth) return [title];
  const words = title.trim().split(/\s+/u);
  let first = '';
  while (words.length && width(`${first} ${words[0]}`.trim()) <= maxWidth) {
    first = `${first} ${words.shift()}`.trim();
  }
  return first && words.length
    ? [first, ellipsize(words.join(' '))]
    : [ellipsize(title)];
};

const ReplaySummary = ({
  caption,
  count,
  yearCount = count,
  annual = false,
  profile,
  children,
}: {
  caption: string;
  count: number;
  yearCount?: number;
  annual?: boolean;
  profile: ReplayProfile;
  children?: ReactNode;
}) => {
  // 녹화 환경의 숫자 글꼴과 관계없이 각 자릿수와 단위의 위치를 고정한다.
  const digits = String(count).padStart(2, '0');
  const columns = Math.max(2, String(yearCount).length);
  const step = Math.min(24, 90 / columns);
  const unitX = SUMMARY_LEFT + columns * step + 5;
  return (
    <g data-layer='replay-summary'>
      <ReplayBase />
      <g transform={annual ? 'translate(0 -38)' : undefined}>
        <RecapProfile {...profile} />
        <text data-replay-caption='' x={SUMMARY_RIGHT} y={PROFILE_CENTER}
          dominantBaseline='central' fontSize={16} fontWeight={700} textAnchor='end' fill='#fff'>
          {caption}
        </text>
        <path d='M39 816 H495' stroke='#e6edf7' opacity={0.24} />
      </g>
      <text data-replay-count='' y={annual ? 840 : 868} aria-label={`${count}권 완독`}
        fill='#ffdb93' fontSize={step * 1.6} fontWeight={800}>
        {Array.from(digits, (digit, i) => (
          <tspan key={i} x={unitX - 5 - (digits.length - i - 0.5) * step} textAnchor='middle'>
            {digit}
          </tspan>
        ))}
        <tspan x={unitX} fontSize={15} fontWeight={600} fill='#fff'>권 완독</tspan>
      </text>
      {children}
    </g>
  );
};

const ReplayCover = ({
  book, right, size = MONTHLY_COVER, y = 832,
}: {
  book: SummaryBook;
  right: number;
  size?: typeof MONTHLY_COVER;
  y?: number;
}) => {
  const { width, height } = size;
  const box = { x: right - width, y, width, height };
  const center = right - width / 2;
  // 실제 표지 비율에 맞춰 왼쪽으로 폭이 늘어나도록 충분한 공간을 둔다.
  const artWidth = height * 1.5;
  return (
    <g data-replay-book='' aria-label={book.title}
      style={{ filter: 'drop-shadow(-1px 0 0.8px rgba(0, 5, 16, 0.48)) drop-shadow(-3px 2px 3px rgba(0, 6, 20, 0.44))' }}>
      {book.masked ? (
        <g data-replay-masked-cover=''>
          <rect {...box} rx={1.5} fill={book.color} />
          <rect {...box} rx={1.5} width={4} fill='#403a37' opacity={0.15} />
          <PrivateBookLock x={center - 7} y={y + height / 2 - 7} size={14} masked />
        </g>
      ) : book.cover ? (
        <image href={book.cover} x={right - artWidth} y={y} width={artWidth}
          height={height} preserveAspectRatio='xMaxYMid meet' />
      ) : (
        <g data-replay-title-cover=''>
          <rect {...box} rx={1.5} fill={book.color ?? '#3c5271'} />
          <rect {...box} rx={1.5} fill='#102139' opacity={0.76} />
          <text
            x={center}
            y={y + height * 0.42}
            textAnchor='middle'
            fontSize={width * 0.132}
            fontWeight={700}
            fill='#fff'
          >
            {titleLines(book.title).map((line, row) => (
              <tspan key={row} x={center} dy={row ? 11 : 0}>
                {line}
              </tspan>
            ))}
          </text>
        </g>
      )}
    </g>
  );
};

const ReplayBookStack = ({ books }: { books: ReplayBook[] }) => {
  const covers = books.slice(0, 5).reverse();
  const spacing = covers.length > 3 ? 37 : 43;
  return (
    <g data-layer='timelapse-covers'>
      {covers.map((book, index) => (
        <ReplayCover
          key={book.id}
          book={book}
          right={SUMMARY_RIGHT - (covers.length - 1 - index) * spacing}
        />
      ))}
    </g>
  );
};

export const TimelapseBadge = ({
  month,
  books,
  cumulative,
  yearCount,
  profile,
}: {
  month: number;
  books: ReplayBook[];
  cumulative: number;
  yearCount: number;
  profile: ReplayProfile;
}) => (
  <g data-layer='timelapse-badge' fontFamily={CARD_FONT}>
    <ReplayHeader>
      <g data-replay-month={month} aria-label={`${month}월`}>
        {Array.from({ length: 12 }, (_, index) => {
          const step = index + 1;
          return (
            <rect
              key={step}
              x={182 + index * 15}
              y={25}
              width={11}
              height={4}
              rx={2}
              fill={step <= month ? '#ffd98a' : '#fff'}
              opacity={step === month ? 1 : step < month ? 0.65 : 0.23}
            />
          );
        })}
      </g>
    </ReplayHeader>
    <ReplaySummary caption={`${month}월 · ${books.length}권`} count={cumulative} yearCount={yearCount} profile={profile}>
      {!!books.length && <ReplayBookStack books={books} />}
    </ReplaySummary>
  </g>
);

const RecapProfile = ({ name, photo, message }: ReplayProfile) => {
  const clip = useId();
  const label = `${recapText(name, 22)}님의 서재`;
  const radius = 20;
  const x = SUMMARY_LEFT + radius;
  const textX = x + radius + 11;
  return (
    <g data-layer='recap-profile' aria-label={label}>
      <defs>
        <clipPath id={clip}><circle cx={x} cy={PROFILE_CENTER} r={radius} /></clipPath>
      </defs>
      <g clipPath={`url(#${clip})`} aria-hidden='true'>
        <circle cx={x} cy={PROFILE_CENTER} r={radius} fill='#354967' />
        <circle cx={x} cy={PROFILE_CENTER - 5} r={6.25} fill='#e3eaf6' />
        <ellipse cx={x} cy={PROFILE_CENTER + 11} rx={11} ry={8.5} fill='#e3eaf6' />
        {photo && (
          <image href={photo} x={x - radius} y={PROFILE_CENTER - radius}
            width={radius * 2} height={radius * 2}
            preserveAspectRatio='xMidYMid slice' />
        )}
      </g>
      <circle cx={x} cy={PROFILE_CENTER} r={radius} fill='none' stroke='#fff' strokeOpacity={0.48} />
      <text x={textX} y={message ? PROFILE_CENTER - 9 : PROFILE_CENTER}
        dominantBaseline='central' fontSize={16} fontWeight={700} fill='#fff'>
        {label}
      </text>
      {message && (
        <text data-replay-profile-message='' x={textX} y={PROFILE_CENTER + 9}
          dominantBaseline='central' fontSize={11.5} fill='#d7e1ef'>
          {recapText(message, 38)}
        </text>
      )}
    </g>
  );
};

const recapText = (text: string, max: number) => {
  const characters = Array.from(text);
  return characters.length > max
    ? `${characters.slice(0, max - 1).join('')}…`
    : text;
};

// 저장할 때도 같은 지연 시간을 읽어 각 요소를 캔버스에 그린다.
const revealAt = (ms: number) => ({
  'data-recap-delay': ms,
  style: { animationDelay: `${ms}ms` },
});

const ReplayMonthlyChart = ({ counts, activeMonths, right }: {
  counts: readonly number[];
  activeMonths: number;
  right: number;
}) => {
  const left = 220;
  const max = Math.max(1, ...counts);
  const step = (right - left) / 12;
  const center = (index: number) => left + (index + 0.5) * step;
  const baseline = 904;
  const tallest = 50;
  return (
    <g data-layer='recap-monthly-chart' role='img'
      aria-label={counts.map((count, index) => `${index + 1}월 ${count}권`).join(', ')}>
      <g {...revealAt(RECAP_REVEAL.chart)}>
        <text x={left} y={823} fontSize={14} fontWeight={600} fill='#f2f5f9'>월별 완독</text>
        {activeMonths > 0 && (
          <text data-layer='recap-active-months' x={right} y={823}
            textAnchor='end' fontSize={12} fill='#c4d4e9'>{activeMonths}개월의 기록</text>
        )}
        <path d={`M${left} ${baseline + 1} H${right}`} stroke='#b8c7dc' opacity={0.22} />
        {counts.map((_, index) => (
          <text key={index} x={center(index)} y={925} textAnchor='middle'
            fontSize={11} fill='#c4d4e9'>{index + 1}</text>
        ))}
      </g>
      {counts.map((count, index) => {
        const height = count ? Math.max(6, count / max * tallest) : 2;
        return (
          <rect key={index} {...revealAt(RECAP_REVEAL.bar(index))} data-recap-bar=''
            x={center(index) - step * 0.265} y={baseline - height} width={step * 0.53}
            height={height} rx={2} fill={count === max ? '#ffdb93' : count ? '#9fbadd' : '#47566b'} />
        );
      })}
      <g {...revealAt(RECAP_REVEAL.peak)}>
        {counts.map((count, index) => count === max && (
          <text key={index} x={center(index)} y={baseline - tallest - 6} textAnchor='middle'
            fontSize={count >= 100 ? 9 : 12} fontWeight={700} fill='#ffdb93'>{count}</text>
        ))}
      </g>
    </g>
  );
};

/** 마지막 밤 장면에는 서재 주인과 한 해 독서 기록을 남긴다. */
export const YearRecap = ({
  yearCount,
  monthlyCounts,
  highlights: { months, favorite },
  yearBook,
  showSummary,
  profile,
}: {
  yearCount: number;
  monthlyCounts: readonly number[];
  highlights: ReturnType<typeof replayHighlights>;
  yearBook: SummaryBook | null;
  showSummary: boolean;
  profile: ReplayProfile;
}) => {
  const activeMonths = months.filter(Boolean).length;
  return (
    <g data-layer={showSummary ? 'year-recap' : 'replay-outro'} fontFamily={CARD_FONT}>
      <ReplayHeader />
      {!showSummary && (
        <>
          <ReplayBase />
          <text data-replay-scene-caption='' x={270} y={804} fill='#fff'
            fontSize={20} fontWeight={700} textAnchor='middle'>
            현재 서재
          </text>
        </>
      )}
      {showSummary && (
        <ReplaySummary annual caption='한 해 결산' count={yearCount} profile={profile}>
          <style data-recap-animation=''>{`
            @keyframes gl-recap-in { from { opacity: 0; } }
            @keyframes gl-recap-grow { from { transform: scaleY(0); } }
            @media (prefers-reduced-motion: no-preference) {
              [data-recap-delay] {
                animation: gl-recap-in ${RECAP_REVEAL.duration}ms ease-out both;
              }
              [data-recap-bar] {
                transform-box: fill-box;
                transform-origin: center bottom;
                animation-name: gl-recap-grow;
              }
            }
          `}</style>
          <ReplayMonthlyChart counts={monthlyCounts} activeMonths={activeMonths}
            right={yearBook ? 415 : SUMMARY_RIGHT} />
          {favorite && (
            <g data-layer='recap-favorite' {...revealAt(RECAP_REVEAL.favorite)}>
              <text x={SUMMARY_LEFT} y={889} fontSize={12} fill='#c4d4e9'>
                {favorite.tied ? '공동 1위 분야' : '가장 많이 읽은 분야'}
              </text>
              <text x={SUMMARY_LEFT} y={916} fontSize={17} fontWeight={700} fill='#fff'>
                {favorite.label}<tspan dx={8} fontSize={15} fill='#ffdb93'>{favorite.count}권</tspan>
              </text>
            </g>
          )}
          {yearBook && (
            <g data-layer='recap-year-book' {...revealAt(RECAP_REVEAL.favorite)}>
              <text x={SUMMARY_RIGHT} y={823} textAnchor='end' fontSize={11} fill='#d7e1ef'>올해의 책</text>
              <ReplayCover book={yearBook} right={SUMMARY_RIGHT} size={YEAR_COVER} y={843} />
            </g>
          )}
        </ReplaySummary>
      )}
    </g>
  );
};

export const ReplayReflection = ({
  opening, line, detail, covers,
}: ReturnType<typeof replayReflection>) => (
  <g data-layer='replay-reflection' fontFamily={CARD_FONT}>
    <ReplayHeader />
    <ReplayBase />
    {covers.map((book, i) => (
      <ReplayCover key={book.id} book={book} size={YEAR_COVER} y={751}
        right={270 + YEAR_COVER.width / 2 + (i - (covers.length - 1) / 2) * 61} />
    ))}
    <g textAnchor='middle' transform={covers.length ? undefined : 'translate(0 -46)'}>
      <text x={270} y={856} fontSize={18} fontWeight={500} fill='#e1e9f4'>{opening}</text>
      <text x={270} y={890} fontSize={line.length > 23 ? 21 : 23}
        fontWeight={700} fill='#ffdb93'>{line}</text>
      {detail && <text x={270} y={919} fontSize={14} fill='#d4e1f2'>{detail}</text>}
    </g>
  </g>
);
