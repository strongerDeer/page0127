'use client';

import { useMemo, useState } from 'react';

import { ArrowLeft } from 'lucide-react';

import { SEA_CLOUDS_BACKGROUND } from '../config/backgrounds';
import { blueBookcase, walnutBookcase } from '../config/walnutBookcase';
import { CAT_SPOTS, catPlacement } from '../model/catSpot';
import { lockedProps, nextMilestone, ROOM_REWARDS } from '../model/milestones';
import { DEFAULT_PROPS, DESK_SETUPS } from '../model/props';
import { type RoomDecor, roomDecorFor } from '../model/roomDecor';
import { planWideRoom, ROOM_SHELF_LIMIT } from '../model/roomGrowthLayout';
import { ROOM_STYLE_OPTIONS, type RoomStyle } from '../model/roomStyle';
import {
  roomPlan,
  type ShelfBook,
  shelfCount,
  stageForBooks,
} from '../model/shelfLayout';
import { shelfPropReservations } from '../model/shelfPropReservations';
import { type AvatarChoice, LibraryScene } from './LibraryScene';

import type { CalendarMonth } from '../model/calendar';

const MAX_BOOKS = ROOM_SHELF_LIMIT;
const STOPS = [0, 1, 50, 100, 200, MAX_BOOKS];
const BOOK_COLORS = [
  '#576f86',
  '#a78563',
  '#5a8290',
  '#c4a980',
  '#ded3bf',
  '#727963',
  '#924f4b',
  '#314c6b',
];
const SAMPLE_BOOKS: ShelfBook[] = Array.from(
  { length: MAX_BOOKS },
  (_, index) => {
    const cover = index % 13 === 0;
    return {
      id: `growth-${index + 1}`,
      title: '',
      kind: cover ? 'cover' : 'spine',
      w: cover ? 116 + (index % 3) * 12 : 14 + ((index * 13) % 22),
      h: 173 + ((index * 17) % 65),
      color:
        BOOK_COLORS[
          (index + Math.floor(index / BOOK_COLORS.length)) % BOOK_COLORS.length
        ],
      art: null,
      demo: true,
      detail: index % 52 === 26 ? {
        author: null,
        cover: null,
        rating: null,
        lifeBook: true,
        review: null,
        completedOn: null,
      } : undefined,
    };
  }
);

const segmented =
  'min-h-9 rounded-md border border-transparent px-2 text-sm text-text-body hover:bg-sunken aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary';

export const RoomGrowthPreview = ({
  initialStyle,
  decor,
  avatar,
  calendar,
  onClose,
}: {
  initialStyle: RoomStyle;
  decor?: RoomDecor;
  avatar: AvatarChoice;
  calendar: CalendarMonth;
  onClose: () => void;
}) => {
  const [count, setCount] = useState(0);
  const [style, setStyle] = useState(initialStyle);
  const [trial, setTrial] = useState<RoomDecor['choices']>({});
  const placed = roomDecorFor(
    { shelf: null, choices: { ...decor?.choices, ...trial } },
    count
  );
  const showVase = Boolean(placed.vase);
  const { plan, stage, overflow, expanded } = useMemo(() => {
    const books = SAMPLE_BOOKS.slice(0, count);
    const options = {
      reserveDeskCalendar: true,
      reserveProps: shelfPropReservations([], undefined, showVase),
    };
    const stage = stageForBooks(books, options);
    const center = roomPlan(stage, books, { ...options, pack: true });
    if (center.remainder.length) {
      const art = style === 'brown' ? walnutBookcase : blueBookcase;
      return { ...planWideRoom(books, art, options), stage };
    }
    return {
      plan: center,
      stage,
      overflow: 0,
      expanded: undefined,
    };
  }, [count, style, showVase]);
  const props = {
    ...DEFAULT_PROPS,
    ...DESK_SETUPS[decor?.deskSetup ?? 'reading'],
    ...lockedProps(count),
    vase: showVase,
  };
  const newest = ROOM_REWARDS.filter((reward) => reward.count <= count).at(-1);
  const next = nextMilestone(count);
  const cat = placed.cat?.cat ?? 'cheese';

  return (
    <section
      aria-label='서재 성장 미리보기'
      className='grid h-svh grid-rows-[auto_minmax(0,1fr)_auto] bg-background'
    >
      <header className='z-10 border-b border-line bg-card'>
        <div className='mx-auto flex w-full max-w-[760px] items-center justify-between gap-2 px-3 pt-2 sm:px-5'>
          <button
            type='button'
            onClick={onClose}
            className='flex min-h-10 items-center gap-1.5 rounded-md pr-2 text-sm font-medium text-text-strong hover:text-primary'
          >
            <ArrowLeft size={16} aria-hidden='true' /> 소품 목록으로
          </button>
          <div role='group' aria-label='성장 미리보기 테마' className='flex'>
            {ROOM_STYLE_OPTIONS.map(({ id, label }) => (
              <button
                key={id}
                type='button'
                className={segmented}
                aria-pressed={style === id}
                onClick={() => setStyle(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className='mx-auto grid w-full max-w-[760px] gap-1 px-3 pb-2 sm:px-5'>
          <div className='flex items-baseline justify-between gap-2'>
            <h1 className='text-base font-semibold text-text-strong'>
              서재 성장 미리보기
            </h1>
            <output className='text-lg font-semibold text-primary tabular-nums'>
              {count}권
            </output>
          </div>
          <input
            type='range'
            min={0}
            max={MAX_BOOKS}
            value={count}
            aria-label='미리보기 완독 권수'
            aria-valuetext={`${count}권`}
            onChange={(event) => setCount(event.currentTarget.valueAsNumber)}
            className='h-7 w-full cursor-pointer accent-primary'
          />
          <div
            className='grid grid-cols-6 gap-1'
            role='group'
            aria-label='권수 바로 보기'
          >
            {STOPS.map((stop) => (
              <button
                key={stop}
                type='button'
                className={segmented}
                aria-pressed={count === stop}
                onClick={() => setCount(stop)}
              >
                {stop}권
              </button>
            ))}
          </div>
        </div>
      </header>
      <figure className='m-0 h-full min-h-0 overflow-hidden bg-[#ddd2bf]'>
        <LibraryScene
          label={`예시 책 ${count - overflow}권을 꽂은 ${plan.stage.name}`}
          plan={plan}
          expandedBookcase={expanded}
          verticalFrame={
            expanded?.top.length
              ? { top: 132, height: 692 }
              : { top: 198, height: 626 }
          }
          avatar={count > 0 ? avatar : 'none'}
          props={props}
          background={SEA_CLOUDS_BACKGROUND}
          backgroundTimed
          minutes={720}
          showClock
          calendar={calendar}
          roomStyle={style}
          placedRewards={placed}
          catAppearance={cat}
          propPositions={{ cat: catPlacement(CAT_SPOTS.day, cat) }}
        />
      </figure>
      <div className='border-t border-line bg-card'>
        <div className='mx-auto flex min-h-14 w-full max-w-[760px] flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 sm:px-5'>
          <div className='text-sm text-text-subtle'>
            <p className='font-semibold text-text-strong'>
              {expanded ? plan.stage.name : `${shelfCount(stage)}칸`}
            </p>
            <p className='text-xs'>
              {overflow > 0
                ? `${count - overflow}권 꽂음 · 자리 부족 ${overflow}권`
                : `예시 책 ${count}권${next ? ` · 다음 보상 ${next.count}권` : ''}`}
            </p>
          </div>
          {newest && (
            <div className='text-right text-xs text-text-subtle'>
              <p>
                {newest.count}권 보상 · {newest.name}
              </p>
              {placed[newest.slot]?.id !== newest.id && (
                <button
                  type='button'
                  className='min-h-8 font-medium text-primary hover:underline'
                  onClick={() =>
                    setTrial({ ...trial, [newest.slot]: newest.id })
                  }
                >
                  이 보상 배치해 보기
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
