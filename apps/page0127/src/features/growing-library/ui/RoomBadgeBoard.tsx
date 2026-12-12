import { useId } from 'react';

import { badgeCoverArt, badgeRoomMagnetSrc } from '@/features/badge/model/badgeCoverArt';
import {
  badgeLevelColor,
  badgePresentation,
} from '@/features/badge/model/badgePresentation';

import { ReadingGoalCard } from './SceneOverlays';

import type { GuestNote } from '../model/guestbook';
import type { Badge, BadgeId } from '@/features/badge/model/badges';

const COLUMNS = 3;
const SLOT_WIDTH = 17;
const SLOT_HEIGHT = 15;
const BOARD_CENTER = 34;
const BOARD_TOP = -132;
const FACE_CENTER_Y = -74;
const NOTE_HEIGHT = 12;
const NOTE_ROW_GAP = 18;
const NOTE_ANGLES = [-5, 5, 3, -4, -3, 4];
const EASEL_ART =
  '/images/library-preview/props/portrait-whiteboard-easel-v1.webp';
const NOTE_COLORS = ['#fbe7a1', '#f9c6cf', '#c9e7c9', '#c8ddf4', '#f6d2a8'];

const RoomBadgeMagnet = ({
  badge,
  x,
  y,
  angle,
  onOpen,
}: {
  badge: Badge;
  x: number;
  y: number;
  angle: number;
  onOpen?: (id: BadgeId) => void;
}) => {
  const printId = useId();
  const { title, cover } = badgePresentation(badge);
  const art = badgeCoverArt(cover);
  const color = badgeLevelColor(badge.id, badge.level);
  const cell = art.crop ?? {
    x: (art.width * art.column) / art.columns,
    y: (art.height * art.row) / art.rows,
    width: art.width / art.columns,
    height: art.height / art.rows,
  };

  return (
    <g
      data-badge={badge.id}
      transform={`translate(${x} ${y})`}
      role={onOpen ? 'button' : undefined}
      tabIndex={onOpen ? 0 : undefined}
      aria-label={onOpen ? `배지 보기: ${title}` : undefined}
      aria-haspopup={onOpen ? 'dialog' : undefined}
      onClick={onOpen && (() => onOpen(badge.id))}
      onKeyDown={
        onOpen &&
        ((event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          if (!event.repeat) onOpen(badge.id);
        })
      }
      className='group/badge-magnet outline-hidden'
    >
      <title>{title}</title>
      <defs>
        <pattern
          id={printId}
          width='100%'
          height='100%'
          viewBox={`${cell.x} ${cell.y} ${cell.width} ${cell.height}`}
          preserveAspectRatio='xMidYMid slice'
        >
          <image
            href={badgeRoomMagnetSrc(art.src)}
            width={art.width}
            height={art.height}
          />
        </pattern>
      </defs>
      <g transform={`rotate(${angle} 8.5 7.5)`} aria-hidden='true'>
        <rect
          x={4}
          y={1.5}
          width={10}
          height={13}
          rx={1.2}
          fill='#352918'
          opacity={0.25}
        />
        <rect
          x={3.5}
          y={0.75}
          width={10}
          height={13}
          rx={1}
          fill={color?.edge ?? '#a68a5a'}
        />
        <rect
          x={3.95}
          y={1.2}
          width={9.1}
          height={12.1}
          rx={0.6}
          fill={`url(#${printId})`}
        />
        <rect
          x={3.65}
          y={0.9}
          width={9.7}
          height={12.7}
          rx={0.9}
          fill='none'
          stroke='#fff4dd'
          strokeOpacity={0.75}
          strokeWidth={0.35}
        />
      </g>
      {onOpen && (
        <rect
          width={SLOT_WIDTH}
          height={SLOT_HEIGHT}
          rx={2}
          fill='transparent'
          pointerEvents='all'
          className='cursor-pointer stroke-transparent stroke-1 group-hover/badge-magnet:stroke-white/65 group-focus-visible/badge-magnet:stroke-white'
        />
      )}
    </g>
  );
};

export const RoomBadgeBoard = ({
  badges,
  notes,
  unreadCount,
  readingGoal,
  onReadingGoalClick,
  walnut,
  onOpen,
  onOpenGuestbook,
}: {
  badges: Badge[];
  notes: GuestNote[];
  unreadCount: number;
  readingGoal?: { target: number; completed: number };
  onReadingGoalClick?: () => void;
  walnut: boolean;
  onOpen?: (id: BadgeId) => void;
  onOpenGuestbook?: () => void;
}) => {
  const rows = Math.ceil(badges.length / COLUMNS);
  const badgeTop = notes.length
    ? -117 + ((3 - rows) * SLOT_HEIGHT) / 2
    : FACE_CENTER_Y - (rows * SLOT_HEIGHT) / 2;
  const noteSlots = notes.map(
    (note, index) => (note.windowSlot ?? index + 1) - 1
  );
  const noteRows = noteSlots.map((slot) => Math.floor(slot / COLUMNS));
  const noteTop =
    badges.length || !notes.length
      ? -67
      : FACE_CENTER_Y -
        ((Math.min(...noteRows) + Math.max(...noteRows)) * NOTE_ROW_GAP +
          NOTE_HEIGHT) /
          2;
  const notesAreaTop = badges.length ? -72 : -123.5;
  const openNotes = notes.length ? onOpenGuestbook : undefined;
  const openUnread = unreadCount > 0 ? onOpenGuestbook : undefined;
  const unreadLabel = unreadCount > 99 ? '99+' : String(unreadCount);
  const badgeWidth = Math.max(16, 7 + unreadLabel.length * 5);

  return (
    <g
      data-prop='badge-board'
      data-board-placement='floor'
      data-export-exclude={
        (!readingGoal && !badges.length && !notes.length) || undefined
      }
      transform='translate(39 716)'
      pointerEvents='none'
    >
      <g aria-hidden='true'>
        <ellipse
          cx={BOARD_CENTER}
          cy={0.15}
          rx={32}
          ry={3.4}
          fill={walnut ? '#3b271a' : '#403629'}
          opacity={0.19}
        />
        <image href={EASEL_ART} x={2} y={BOARD_TOP} width={64} height={132} />
        <rect
          data-board-face='true'
          x={8}
          y={-123.5}
          width={52}
          height={99}
          fill='none'
        />
      </g>
      {readingGoal && (
        <ReadingGoalCard
          center={BOARD_CENTER}
          bottom={BOARD_TOP + 6}
          {...readingGoal}
          onOpen={onReadingGoalClick}
        />
      )}
      {onOpen && badges[0] && (
        <rect
          x={5}
          y={badgeTop}
          width={58}
          height={rows * SLOT_HEIGHT}
          rx={2}
          fill='transparent'
          className='pointer-events-none max-sm:pointer-events-auto'
          onClick={() => onOpen(badges[0].id)}
        />
      )}
      {badges.map((badge, index) => {
        const row = Math.floor(index / COLUMNS);
        const rowSize = Math.min(COLUMNS, badges.length - row * COLUMNS);
        const column = index % COLUMNS;
        return (
          <RoomBadgeMagnet
            key={badge.id}
            badge={badge}
            x={BOARD_CENTER + (column - rowSize / 2) * SLOT_WIDTH}
            y={badgeTop + row * SLOT_HEIGHT}
            angle={[-5, 3, -2, 4, -3, 5, -4, 2, 4][index] ?? 0}
            onOpen={onOpen}
          />
        );
      })}
      <g
        data-layer='guest-notes'
        role={openNotes ? 'button' : undefined}
        tabIndex={openNotes ? 0 : undefined}
        aria-label={
          openNotes ? `화이트보드 방명록 · 쪽지 ${notes.length}장` : undefined
        }
        aria-haspopup={openNotes ? 'dialog' : undefined}
        onClick={openNotes}
        onKeyDown={
          openNotes &&
          ((event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (!event.repeat) openNotes();
          })
        }
        className='group/board-notes outline-hidden'
      >
        {openNotes && (
          <>
            <rect
              x={3}
              y={notesAreaTop}
              width={62}
              height={-10 - notesAreaTop}
              fill='transparent'
              className='pointer-events-none max-sm:pointer-events-auto'
            />
            <rect
              x={8.5}
              y={notesAreaTop + 2}
              width={51}
              height={-28 - notesAreaTop}
              rx={2.5}
              fill='transparent'
              pointerEvents='all'
              className='cursor-pointer stroke-transparent group-hover/board-notes:stroke-[#b4baad] group-focus-visible/board-notes:stroke-[#737c6c]'
            />
          </>
        )}
        {notes.map((note, index) => {
          const slot = noteSlots[index];
          const x = BOARD_CENTER - 22.5 + (slot % COLUMNS) * 16;
          const y = noteTop + noteRows[index] * NOTE_ROW_GAP;
          return (
            <g
              key={note.id}
              data-note={note.id}
              className='gl-season-in'
              transform={`translate(${x} ${y}) rotate(${NOTE_ANGLES[slot] ?? 0} 6.5 6)`}
              pointerEvents={openNotes ? 'all' : undefined}
            >
              <title>{`${note.name}: ${note.text}`}</title>
              <path
                d='M.5 1H13.5V11L11.5 13H.5Z'
                fill='#515048'
                opacity={0.2}
              />
              <path
                d='M0 0H13V10L11 12H0Z'
                fill={NOTE_COLORS[slot % NOTE_COLORS.length]}
              />
              <path d='M11 12 10.8 9.9 13 10Z' fill='#695141' opacity={0.2} />
              <path
                d='M2.5 4H10.5M2.5 6.2H9'
                stroke='#6b5a4a'
                strokeWidth={0.5}
                opacity={0.55}
              />
            </g>
          );
        })}
      </g>
      {openUnread && (
        <g
          data-unread-guestbook-count={unreadCount}
          data-export-exclude
          transform={`translate(${readingGoal ? 68 : 62} -129)`}
          role='button'
          tabIndex={0}
          aria-label={`읽지 않은 방명록 ${unreadCount}개 보기`}
          aria-haspopup='dialog'
          onClick={openUnread}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (!event.repeat) openUnread();
          }}
          className='group/board-unread cursor-pointer outline-hidden'
        >
          <rect
            x={-16}
            y={-14}
            width={32}
            height={26}
            fill='transparent'
            pointerEvents='all'
          />
          <rect
            x={-badgeWidth / 2}
            y={-8}
            width={badgeWidth}
            height={16}
            rx={8}
            strokeWidth={1.25}
            className='fill-primary stroke-white group-hover/board-unread:brightness-110 group-focus-visible/board-unread:stroke-[2.5]'
          />
          <text
            aria-hidden='true'
            textAnchor='middle'
            y={3.2}
            fontSize={9}
            className='fill-primary-foreground font-bold tabular-nums'
          >
            {unreadLabel}
          </text>
        </g>
      )}
    </g>
  );
};
