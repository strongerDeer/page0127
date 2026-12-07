/**
 * 장면 위에 얹는 작은 그림들 — 방명록 쪽지, 1년 돌려보기 달 표시.
 */

export type GuestNote = { id: string; name: string; text: string };

const NOTE_COLORS = ['#fbe7a1', '#f9c6cf', '#c9e7c9', '#c8ddf4', '#f6d2a8'];
/** 쪽지 붙일 자리 — 책상 앞 모서리. 가운데(아바타·의자)는 비워 둔다 */
const NOTE_SPOTS = [
  { x: 160, r: -6 },
  { x: 336, r: 5 },
  { x: 172, r: 4 },
  { x: 350, r: -4 },
  { x: 184, r: -3 },
  { x: 364, r: 6 },
];
export const NOTE_MAX = NOTE_SPOTS.length;

/**
 * 방명록 쪽지(HJ, 2026-12-07) — 친구 서재에 놀러 가서 책상에 포스트잇을 붙이고 온다.
 * 최근 쪽지부터 책상 앞 모서리에 붙는다. 글은 장면에서 읽기엔 작아서, 장면엔 쪽지만 보이고 글은 아래 목록에서 읽는다.
 */
export const GuestNotes = ({ notes }: { notes: GuestNote[] }) => (
  <g data-layer='guest-notes'>
    {notes.slice(0, NOTE_MAX).map((note, i) => {
      const spot = NOTE_SPOTS[i];
      const size = 9.5;
      const y = 607;
      return (
        <g
          key={note.id}
          data-note={note.id}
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
export const TimelapseBadge = ({
  label,
  count,
  note,
}: {
  label: string;
  count: number;
  /** "이번 달 +3권", "책장이 늘었어요!" */
  note?: string;
}) => (
  <g data-layer='timelapse-badge'>
    <rect
      x={150}
      y={34}
      width={240}
      height={46}
      rx={23}
      fill='#fffdf8'
      opacity={0.92}
    />
    <text
      x={270}
      y={56}
      textAnchor='middle'
      fontSize={17}
      fontWeight={700}
      fill='#2d3b52'
    >
      {label}
    </text>
    <text x={270} y={73} textAnchor='middle' fontSize={11} fill='#5c6a80'>
      {`다 읽은 책 ${count}권${note ? ` · ${note}` : ''}`}
    </text>
  </g>
);
