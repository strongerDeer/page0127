/**
 * 장면 위에 얹는 작은 그림들 — 방명록 쪽지, 1년 돌려보기 달 표시.
 */

/** attached: 창에 붙여 둘지(주인이 떼면 목록에만 남는다 — HJ, 2026-12-07 "붙여 놓고 뗄 수도 있게") */
export type GuestNote = {
  id: string;
  name: string;
  text: string;
  attached: boolean;
  /** 남긴 달(올해 1~12) — 1년 돌려보기에서 그달이 되어야 창에 붙는다(HJ 12/8 "시간 따라 쌓이게") */
  month: number;
};

const NOTE_COLORS = ['#fbe7a1', '#f9c6cf', '#c9e7c9', '#c8ddf4', '#f6d2a8'];
/**
 * 쪽지 붙일 자리 — 창문 유리(HJ C안, 2026-12-07). 아바타 머리(창 아래 가운데)에 가리지 않게
 * 유리 두 칸의 가운데쯤에 엇갈려 붙인다. 창밖 풍경을 다 덮지 않도록 여섯 장까지만.
 */
const NOTE_SPOTS = [
  { x: 216, y: 432, r: -5 },
  { x: 300, y: 444, r: 4 },
  { x: 236, y: 462, r: 3 },
  { x: 314, y: 418, r: -4 },
  { x: 222, y: 396, r: 6 },
  { x: 290, y: 476, r: -3 },
];
export const NOTE_MAX = NOTE_SPOTS.length;

/**
 * 방명록 쪽지(HJ, 2026-12-07) — 친구 서재에 놀러 가서 창문에 포스트잇을 붙이고 온다.
 * 붙여 둔 쪽지만, 최근 쪽지부터 창문 유리에 붙는다. 글은 장면에서 읽기엔 작아서, 장면엔 쪽지만 보이고 글은 아래 목록에서 읽는다.
 */
export const GuestNotes = ({
  notes,
  upToMonth,
}: {
  notes: GuestNote[];
  /** 돌려보기 중이면 그달까지 남긴 쪽지만 — 오래된 쪽지부터 자리를 차지해 달마다 한 장씩 쌓인다 */
  upToMonth?: number;
}) => (
  <g data-layer='guest-notes'>
    {(upToMonth === undefined
      ? notes
      : [...notes]
          .filter((note) => note.month <= upToMonth)
          .sort((a, b) => a.month - b.month)
    )
      .filter((note) => note.attached)
      .slice(0, NOTE_MAX)
      .map((note, i) => {
        const spot = NOTE_SPOTS[i];
        const size = 12;
        const y = spot.y;
        return (
          <g
            key={note.id}
            data-note={note.id}
            className='gl-season-in'
            transform={`rotate(${spot.r} ${spot.x + size / 2} ${y})`}
          >
            <title>{`${note.name}: ${note.text}`}</title>
            <rect
              x={spot.x + 0.5}
              y={y + 0.6}
              width={size}
              height={size}
              fill='#2c3e55'
              opacity={0.18}
            />
            <path
              d={`M${spot.x} ${y} H${spot.x + size} V${y + size - 2} L${spot.x + size - 2} ${y + size} H${spot.x} Z`}
              fill={NOTE_COLORS[i % NOTE_COLORS.length]}
            />
            <path
              d={`M${spot.x + size} ${y + size - 2} L${spot.x + size - 2.2} ${y + size - 2.2} L${spot.x + size - 2} ${y + size} Z`}
              fill='#000'
              opacity={0.12}
            />
            <path
              d={`M${spot.x + 2} ${y + 3.4} H${spot.x + size - 2} M${spot.x + 2} ${y + 5.4} H${spot.x + size - 3}`}
              stroke='#6b5a4a'
              strokeWidth={0.45}
              opacity={0.55}
            />
          </g>
        );
      })}
  </g>
);

/** 1년 돌려보기 — 장면 위쪽에 "2026년 3월 · 24권" */
/**
 * 1년 돌려보기 달 표시(HJ 12/8) — 공유 카드와 같은 모양으로, 바닥 쪽 어두운 띠에
 * "○○님의 서재"를 크게, 그 아래 그달·권수를 둔다. 오른쪽 아래(공유 카드의 "올해의 책" 자리)엔
 * 그달 다 읽은 책 표지를 겹쳐 세운다. 영상으로 저장해도 누구 서재인지, 무슨 책을 읽었는지 남는다.
 */
const CARD_FONT =
  "Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
const COVER = { w: 56, h: 84, step: 16, max: 3 } as const;

export const TimelapseBadge = ({
  owner,
  label,
  count,
  note,
  covers = [],
}: {
  owner: string;
  /** "2026년 4월" */
  label: string;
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
      <text
        x={20}
        y={36}
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize={15}
        fontWeight={700}
        fill='#2b3550'
        opacity={0.75}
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
  return (
    <g data-layer='year-recap' fontFamily={CARD_FONT}>
      <defs>
        <linearGradient id='gl-recap-band' x1='0' y1='0' x2='0' y2='1'>
          <stop stopColor='#141c30' stopOpacity={0} />
          <stop offset='.35' stopColor='#141c30' stopOpacity={0.55} />
          <stop offset='1' stopColor='#141c30' stopOpacity={0.82} />
        </linearGradient>
      </defs>
      <text
        x={20}
        y={36}
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize={15}
        fontWeight={700}
        fill='#2b3550'
        opacity={0.75}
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
