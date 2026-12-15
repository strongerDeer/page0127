import { type ReactNode, useId } from 'react';

import type { ReplayBook } from '../model/timelapse';

/** 돌려보기 화면과 저장 영상에 공통으로 쓰는 SVG 텍스트. */
const CARD_FONT =
  "Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
const SUMMARY_LEFT = 39;
const SUMMARY_RIGHT = 495;
const COVER = { width: 44, height: 66, gap: 8, max: 3, y: 831 } as const;
const DETAILS_RIGHT = SUMMARY_RIGHT - (COVER.width + COVER.gap) * COVER.max;

type SummaryBook = Pick<ReplayBook, 'title' | 'cover'> &
  Partial<Pick<ReplayBook, 'color'>>;

type ReplayProfile = { name: string; photo: string | null };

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
  profile,
  books,
  bookLabel,
  bookLayer,
  children,
}: {
  caption: string;
  count: string;
  profile: ReplayProfile;
  books: SummaryBook[];
  bookLabel: string;
  bookLayer: 'timelapse-covers' | 'recap-year-book';
  children?: ReactNode;
}) => {
  const band = useId();
  const firstX =
    SUMMARY_RIGHT -
    COVER.width -
    (books.length - 1) * (COVER.width + COVER.gap);
  return (
    <g data-layer='replay-summary'>
      <defs>
        <linearGradient id={band} x2='0' y2='1'>
          <stop stopColor='#192439' stopOpacity={0} />
          <stop offset={0.38} stopColor='#192439' stopOpacity={0.86} />
          <stop offset={1} stopColor='#192439' stopOpacity={0.98} />
        </linearGradient>
      </defs>
      <rect x={0} y={700} width={540} height={260} fill={`url(#${band})`} />
      <RecapProfile {...profile} />
      <text
        data-replay-caption=''
        x={SUMMARY_RIGHT}
        y={785}
        fontSize={15}
        fontWeight={700}
        textAnchor='end'
        fill='#fff'
      >
        {caption}
      </text>
      <text
        data-replay-count=''
        x={SUMMARY_LEFT}
        y={859}
        fill='#ffdb93'
        fontSize={35}
        fontWeight={800}
      >
        {count}
        <tspan dx={5} fontSize={15} fontWeight={600} fill='#fff'>
          권 완독
        </tspan>
      </text>
      {!!books.length && (
        <g data-layer={bookLayer}>
          <text
            x={SUMMARY_RIGHT}
            y={818}
            textAnchor='end'
            fontSize={11}
            fontWeight={600}
            fill='#d7e1ef'
          >
            {bookLabel}
          </text>
          {books.map((book, index) => (
            <ReplayCover
              key={index}
              book={book}
              x={firstX + index * (COVER.width + COVER.gap)}
            />
          ))}
        </g>
      )}
      {children}
    </g>
  );
};

const ReplayCover = ({ book, x }: { book: SummaryBook; x: number }) => {
  const box = { x, y: COVER.y, width: COVER.width, height: COVER.height };
  const center = x + COVER.width / 2;
  return (
    <g data-replay-book='' aria-label={book.title}>
      {book.cover ? (
        <image href={book.cover} {...box} preserveAspectRatio='xMidYMid meet' />
      ) : (
        <g data-replay-title-cover=''>
          <rect {...box} rx={1.5} fill={book.color ?? '#3c5271'} />
          <rect {...box} rx={1.5} fill='#102139' opacity={0.76} />
          <text
            x={center}
            y={COVER.y + 29}
            textAnchor='middle'
            fontSize={7.4}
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

export const TimelapseBadge = ({
  month,
  books,
  profile,
}: {
  month: number;
  books: ReplayBook[];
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
    <ReplaySummary
      caption={`${month}월`}
      count={String(books.length)}
      profile={profile}
      books={books.slice(0, COVER.max)}
      bookLabel='이달의 책'
      bookLayer='timelapse-covers'
    />
  </g>
);

const RecapProfile = ({ name, photo }: ReplayProfile) => {
  const clip = useId();
  const characters = Array.from(name);
  const label =
    characters.length > 17 ? `${characters.slice(0, 16).join('')}…` : name;

  return (
    <g
      data-layer='recap-profile'
      aria-label={`${name}님의 프로필`}
      transform='translate(15 -21)'
    >
      <g transform='translate(39 801) scale(0.7333) translate(-39 -801)'>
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
      </g>
      <text x={57} y={806} fontSize={14} fontWeight={700} fill='#fff'>
        {label}
      </text>
    </g>
  );
};

const recapText = (text: string, max: number) => {
  const characters = Array.from(text);
  return characters.length > max
    ? `${characters.slice(0, max - 1).join('')}…`
    : text;
};

/** 마지막 밤 장면에는 서재 주인과 한 해 독서 기록을 남긴다. */
export const YearRecap = ({
  yearCount,
  bestMonth,
  bestMonthCount,
  yearBook,
  showSummary,
  profile,
  analysis,
}: {
  yearCount: number;
  bestMonth: number | null;
  bestMonthCount: number;
  yearBook: { title: string; cover: string | null } | null;
  showSummary: boolean;
  profile: ReplayProfile;
  analysis?: { title: string | null; headline: string | null };
}) => {
  const analysisTitle = analysis?.title?.trim();
  const analysisHeadline = analysis?.headline?.trim();
  const detailWidth = DETAILS_RIGHT - SUMMARY_LEFT;
  return (
    <g
      data-layer={showSummary ? 'year-recap' : 'replay-outro'}
      fontFamily={CARD_FONT}
    >
      <ReplayHeader />
      {showSummary && (
        <g className='gl-season-in'>
          <ReplaySummary
            caption='한 해 결산'
            count={yearCount > 0 ? `+${yearCount}` : '0'}
            profile={profile}
            books={yearBook?.cover ? [yearBook] : []}
            bookLabel='올해의 책'
            bookLayer='recap-year-book'
          >
            {bestMonth !== null && (
              <text x={SUMMARY_LEFT} y={883} fontSize={11} fill='#c6d3e4'>
                가장 많이 읽은 달
                <tspan dx={8} fontWeight={700} fill='#fff'>
                  {`${bestMonth}월 · ${bestMonthCount}권`}
                </tspan>
              </text>
            )}
            {(analysisTitle || analysisHeadline) && (
              <g data-layer='recap-analysis'>
                <text
                  x={SUMMARY_LEFT}
                  y={911}
                  fontSize={11}
                  fontWeight={700}
                  fill='#ffdb93'
                >
                  취향 분석
                  {analysisTitle && (
                    <tspan dx={8} fontSize={13} fill='#fff'>
                      {recapText(
                        analysisTitle,
                        Math.floor((detailWidth - 53) / 13)
                      )}
                    </tspan>
                  )}
                </text>
                {analysisHeadline && (
                  <text x={SUMMARY_LEFT} y={930} fontSize={11} fill='#d7e1ef'>
                    {recapText(analysisHeadline, Math.floor(detailWidth / 11))}
                  </text>
                )}
              </g>
            )}
          </ReplaySummary>
        </g>
      )}
    </g>
  );
};
