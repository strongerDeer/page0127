'use client';

import { useId, useState } from 'react';

import { Lock } from 'lucide-react';

import { RenderWhenNear } from '@/shared/ui/RenderWhenNear';

import { EREADER_ART, IMAC_SCREEN, imacWallpaper, sceneAssets } from '../config/sceneAssets';
import { walnutPropImages } from '../config/walnutBookcase';
import {
  FIRST_RELEASE_ROOM_REWARDS,
  ROOM_REWARD_LOCATIONS,
  ROOM_REWARDS,
  type RoomReward,
} from '../model/milestones';
import { type DeskSetup, IMAC_PART_IDS } from '../model/props';
import {
  isRoomTasteHidden,
  ROOM_DESK_OPTIONS,
  type RoomDecor,
  roomDecorFor,
  setRoomRewardHidden,
  setRoomTasteHidden,
} from '../model/roomDecor';
import { type RoomStyle } from '../model/roomStyle';
import {
  isShelfTaste,
  TASTE_RULES,
  TASTE_THRESHOLD,
  tasteCounts,
  type TasteId,
} from '../model/tasteProps';
import { DeskLightFixture, deskLightGeometry } from './ReadingLights';
import { RoomFinishFilter } from './RoomFinishFilter';
import { RoomSelect } from './RoomSelect';
import { TasteProp } from './TasteProp';

import type { ReactNode } from 'react';

const TASTE_LOCATIONS: Record<TasteId, string> = {
  candle: '책 옆이나 빈 선반',
  flowers: '책 옆이나 빈 선반',
  frame: '책 옆이나 빈 선반',
  teapot: '책 옆이나 빈 선반',
  flask: '책 옆이나 빈 선반',
  brushes: '책 옆이나 빈 선반',
  'plaster-bust': '책 옆이나 빈 선반',
  trophy: '책 옆이나 빈 선반',
  hourglass: '책 옆이나 빈 선반',
  'development-laptop': '책상 오른쪽',
  'science-globe': '선반, 책상 또는 바닥',
  'travel-map': '창 위 오른쪽 칸 또는 벽',
  'travel-postcards': '선반 또는 왼쪽 창턱',
  'astronomy-telescope': '오른쪽 창턱',
  'plants-pot': '선반 또는 책상 오른쪽 앞 바닥',
};

const catalogDesk = sceneAssets.props.find((part) => part.id === 'desk');
const catalogComputer = sceneAssets.props.find(
  (part) => part.id === 'computer'
);
const catalogLamp = catalogDesk
  ? deskLightGeometry(catalogDesk, catalogComputer)
  : null;

const tab =
  'rounded-full border border-line px-3 py-1.5 text-sm text-text-body aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary';
const emptyDecor: RoomDecor = { choices: {}, shelf: null };

const CAT_CARD_ART: Readonly<Partial<Record<string, string>>> = {
  cat: '/images/library-preview/props/cat-cheese-card-sit-v1.webp',
  'cat-black': '/images/library-preview/props/cat-black-card-sit-v1.webp',
  'cat-calico': '/images/library-preview/props/cat-calico-sit-v2.webp',
};

const PROP_NAMES: Record<string, string> = {
  rug: '러그',
  mug: '머그',
  'print-olive': '벽 액자',
  cat: '고양이',
};

const REWARD_SWATCHES: Record<string, string> = {
  rug: 'repeating-linear-gradient(#256bc1 0 4px, #f6e8ca 4px 8px)',
  'rug-oat-border': 'radial-gradient(circle, #e5d3b5 53%, #ba926e 55%)',
  'rug-navy': 'repeating-linear-gradient(#223c64 0 4px, #8193a8 4px 5px)',
  'rug-cream': '#e9dcc4',
  'rug-coral': 'radial-gradient(circle, #f1e0cf 53%, #c88269 55%)',
  'desk-lamp': '#d5cec2',
  'lamp-ivory': '#eee8d6',
  'lamp-leaf': '#9ca180',
  mug: '#2162ba',
  'mug-cream': '#eee4cf',
  'mug-sage': '#a4ae83',
  'mug-rose': '#bd828c',
  'print-olive': 'linear-gradient(135deg, #eee1c9 25%, #8e9473)',
  'frame-horizon': 'linear-gradient(#baced5 55%, #7d9da8 55%)',
  'frame-garden': 'linear-gradient(135deg, #a8b393, #e5ae85)',
  'cat-house': '#dfb68a',
  'cat-house-dark': '#967259',
  cat: 'repeating-linear-gradient(135deg, #d0a16a 0 3px, #e2bf93 3px 6px)',
  'cat-black': '#46454b',
  'cat-calico': 'conic-gradient(#e4b081 0 32%, #756154 32% 57%, #f5e9d9 57%)',
};

const rewardGroups = new Map<string, RoomReward[]>();
for (const reward of ROOM_REWARDS) {
  const variants = rewardGroups.get(reward.prop);
  if (variants) variants.push(reward);
  else rewardGroups.set(reward.prop, [reward]);
}

const deskSetupPreviews = {
  reading: {
    viewBox: '227 547 96 66',
    parts: sceneAssets.props.filter(({ id }) => id === 'reading-stand'),
  },
  computer: {
    viewBox: '222 520 108 93',
    parts: sceneAssets.props.filter(({ id }) => IMAC_PART_IDS.some((part) => part === id)),
  },
  ebook: {
    viewBox: '0 0 44 54',
    parts: [{ id: 'ereader', src: EREADER_ART, x: 5.5, y: 4, w: 33, h: 46 }],
  },
} satisfies Record<Exclude<DeskSetup, 'none'>, {
  viewBox: string;
  parts: readonly { id: string; src: string; x: number; y: number; w: number; h: number }[];
}>;

const DeskSetupPreview = ({ setup }: { setup: Exclude<DeskSetup, 'none'> }) => {
  const { viewBox, parts } = deskSetupPreviews[setup];
  return (
    <svg viewBox={viewBox} className='h-16 w-full' aria-hidden='true'>
      {parts.map(({ id, src, x, y, w, h }) => (
        <image key={id} href={src} x={x} y={y} width={w} height={h} />
      ))}
      {setup === 'computer' && (
        <image
          href={imacWallpaper(720)}
          x={IMAC_SCREEN.x}
          y={IMAC_SCREEN.y}
          width={IMAC_SCREEN.w}
          height={IMAC_SCREEN.h}
        />
      )}
    </svg>
  );
};

type Props = {
  books: { category?: string | null; is_public?: boolean }[];
  decor?: RoomDecor;
  style: RoomStyle;
  onChange?: (decor: RoomDecor) => void;
  onPreviewGrowth?: (style: RoomStyle) => void;
};

const DecorCard = ({
  name,
  condition,
  location,
  locked,
  children,
  options,
  action,
}: {
  name: string;
  condition: string;
  location: string;
  locked: boolean;
  children: ReactNode;
  options?: ReactNode;
  action?: ReactNode;
}) => (
  <li className='flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-card'>
    <div className={`relative shrink-0 bg-sunken/70 ${action ? 'h-25 px-3 pt-2' : 'h-28 p-3'}`}>
      <div aria-hidden='true' className={`h-full ${action ? 'pb-5' : ''}`}>
        <RenderWhenNear
          className='flex h-full items-center justify-center'
          placeholder={null}
          rootMargin='120px 0px'
        >
          {children}
        </RenderWhenNear>
      </div>
      {action && <div className='absolute right-3 -bottom-1'>{action}</div>}
    </div>
    <div className='flex flex-1 flex-col gap-1 px-3 py-2.5'>
      <h3 className='text-sm font-semibold break-keep text-text-strong'>
        {name}
      </h3>
      {options}
      <p className='text-xs leading-relaxed break-keep text-text-subtle'>
        {location}
      </p>
      <p className='flex items-center gap-1 text-xs leading-relaxed break-keep text-text-subtle'>
        {locked && <Lock size={11} className='shrink-0' aria-hidden='true' />}
        {condition}
      </p>
    </div>
  </li>
);

const PlacementButton = ({
  name,
  placed,
  onClick,
}: {
  name: string;
  placed: boolean;
  onClick: () => void;
}) => (
  <button
    type='button'
    aria-label={`${name} ${placed ? '빼기' : '놓기'}`}
    className='group flex min-h-11 min-w-11 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-primary'
    onClick={onClick}
  >
    <span
      className={`inline-flex h-6 min-w-10 items-center justify-center rounded-md border px-2 text-xs font-medium ${placed ? 'border-line bg-card text-text-body group-hover:bg-sunken' : 'border-primary/20 bg-card text-primary group-hover:bg-accent'}`}
    >
      {placed ? '빼기' : '놓기'}
    </span>
  </button>
);

const RewardCard = ({
  variants,
  activeId,
  count,
  style,
  onPlacementChange,
}: {
  variants: readonly RoomReward[];
  activeId?: string;
  count: number;
  style: RoomStyle;
  onPlacementChange?: () => void;
}) => {
  const [previewId, setPreviewId] = useState<string>();
  const reward =
    variants.find(({ id }) => id === (previewId ?? activeId)) ?? variants[0];
  const { id, prop, name, slot, src, finish } = reward;
  const finishId = useId();
  const filter = finish ? `url(#${finishId})` : undefined;
  const art =
    CAT_CARD_ART[id] ??
    src ??
    (style === 'brown' ? walnutPropImages[prop] : undefined) ??
    sceneAssets.props.find((part) => part.id === prop)?.src;
  const locked = reward.count > count;
  const multiple = variants.length > 1;
  const cardName = PROP_NAMES[prop] ?? variants[0].name;

  return (
    <DecorCard
      name={cardName}
      condition={`${multiple ? `${name} · ` : ''}${locked ? `${reward.count}권에 열려요` : `완독 ${reward.count}권 보상`}`}
      location={ROOM_REWARD_LOCATIONS[slot]}
      locked={locked}
      action={
        onPlacementChange && (
          <PlacementButton
            name={cardName}
            placed={Boolean(activeId)}
            onClick={onPlacementChange}
          />
        )
      }
      options={
        multiple && (
          <div
            className='flex flex-wrap'
            role='group'
            aria-label={`${cardName} 디자인`}
          >
            {variants.map((variant) => {
              const swatch =
                style === 'brown' && variant.id === 'rug'
                  ? 'repeating-linear-gradient(#223b66 0 4px, #e8d5b9 4px 8px)'
                  : REWARD_SWATCHES[variant.id];
              return (
                <button
                  key={variant.id}
                  type='button'
                  aria-label={`${variant.name} 미리보기 · ${variant.count}권`}
                  title={`${variant.name} · ${variant.count}권`}
                  aria-pressed={variant.id === id}
                  className='group grid size-9 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-primary'
                  onClick={() => setPreviewId(variant.id)}
                >
                  <span
                    className='grid size-6 place-items-center rounded-full border border-black/15 group-aria-pressed:ring-2 group-aria-pressed:ring-primary group-aria-pressed:ring-offset-2 group-aria-pressed:ring-offset-card'
                    style={{ background: swatch }}
                    aria-hidden='true'
                  >
                    {variant.count > count && (
                      <Lock
                        size={11}
                        className='rounded-sm bg-white/80 p-0.5 text-slate-800'
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )
      }
    >
      {prop === 'desk-lamp' && catalogLamp ? (
        <svg viewBox='170 505 176 104' className='size-full' aria-hidden='true'>
          {finish && (
            <defs>
              <RoomFinishFilter id={finishId} finish={finish} />
            </defs>
          )}
          <DeskLightFixture
            layout={catalogLamp}
            walnut={style === 'brown'}
            finish={filter}
          />
        </svg>
      ) : art && finish ? (
        <svg className='size-full' aria-hidden='true'>
          <defs>
            <RoomFinishFilter id={finishId} finish={finish} />
          </defs>
          <image href={art} width='100%' height='100%' filter={filter} />
        </svg>
      ) : (
        art && (
          // eslint-disable-next-line @next/next/no-img-element -- 서재에서 쓰는 투명 원본과 색을 그대로 확인한다.
          <img
            src={art}
            alt=''
            loading='lazy'
            className='size-full object-contain'
          />
        )
      )}
    </DecorCard>
  );
};

export const RoomDecorCatalog = ({
  books,
  decor = emptyDecor,
  style,
  onChange,
  onPreviewGrowth,
}: Props) => {
  const [kind, setKind] = useState<'rewards' | 'tastes'>('rewards');
  const shelfPreferenceHelp = useId();
  const deskSetup = decor.deskSetup ?? 'reading';
  const placed = roomDecorFor(
    decor,
    books.length,
    onChange ? FIRST_RELEASE_ROOM_REWARDS : ROOM_REWARDS
  );
  const nextReward = onChange && FIRST_RELEASE_ROOM_REWARDS.find(
    ({ count }) => count > books.length
  );
  const shownRewardGroups = onChange
    ? FIRST_RELEASE_ROOM_REWARDS.filter(({ count }) => count <= books.length)
        .map((reward) => [reward.prop, [reward]] as const)
    : Array.from(rewardGroups);
  const tastes = new Map(
    tasteCounts(books).map(({ id, count }) => [id, count])
  );

  const earnedTastes = TASTE_RULES.filter(
    ({ id }) => (tastes.get(id) ?? 0) >= TASTE_THRESHOLD
  );

  const shelfChoices = earnedTastes.filter(
    ({ id }) =>
      isShelfTaste(id) &&
      (id === decor.shelf || !isRoomTasteHidden(decor, id))
  );
  const shelfChoice = shelfChoices.find(({ id }) => id === decor.shelf);

  return (
    <section aria-label='소품 목록' className='space-y-4 px-4 pt-4 pb-6'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex gap-1.5' role='group' aria-label='소품 종류'>
          <button
            type='button'
            className={tab}
            aria-pressed={kind === 'rewards'}
            onClick={() => setKind('rewards')}
          >
            완독 보상
          </button>
          <button
            type='button'
            className={tab}
            aria-pressed={kind === 'tastes'}
            onClick={() => setKind('tastes')}
          >
            취향 소품
          </button>
        </div>
      </div>
      {onPreviewGrowth && (
        <button
          type='button'
          onClick={() => onPreviewGrowth(style)}
          className='flex min-h-10 w-full items-center justify-between rounded-lg border border-line bg-sunken/50 px-3 py-2 text-sm font-medium text-text-strong hover:border-primary'
        >
          <span>서재 성장 미리보기</span>
          <span className='text-xs text-text-subtle'>0–500권</span>
        </button>
      )}
      <p className='text-sm leading-relaxed text-text-subtle'>
        {kind === 'rewards'
          ? `완독 ${books.length.toLocaleString('ko-KR')}권`
          : '같은 분야를 3권 완독하면 취향 소품을 얻어요.'}
      </p>
      {kind === 'rewards' && nextReward && (
        <p className='text-sm text-text-body'>
          {nextReward.name} · {nextReward.count}권 완독 시
        </p>
      )}
      {onChange && (
        <fieldset className='min-w-0'>
          <legend className='mb-2 text-sm font-medium text-text-strong'>책상 구성</legend>
          <div className='grid grid-cols-3 gap-2'>
            {ROOM_DESK_OPTIONS.map(({ id, label }) => (
              <button
                key={id}
                type='button'
                className='grid min-w-0 justify-items-center gap-1 rounded-lg border border-line bg-sunken/55 px-1.5 py-2 text-xs font-medium text-text-body hover:bg-sunken focus-visible:outline-2 aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary'
                aria-pressed={deskSetup === id}
                onClick={() => {
                  if (deskSetup !== id) onChange({ ...decor, deskSetup: id });
                }}
              >
                <DeskSetupPreview setup={id} />
                <span>{label}</span>
              </button>
            ))}
          </div>
          {deskSetup !== 'none' && (
            <div className='mt-2 flex justify-end'>
              <PlacementButton
                name='책상 소품'
                placed
                onClick={() => onChange({ ...decor, deskSetup: 'none' })}
              />
            </div>
          )}
        </fieldset>
      )}
      {kind === 'tastes' && !earnedTastes.length && (
        <p className='text-sm text-text-subtle'>아직 획득한 취향 소품이 없어요.</p>
      )}
      {kind === 'tastes' && onChange && shelfChoices.length > 0 && (
        <label className='grid gap-2 rounded-lg border border-line bg-sunken/35 p-3'>
          <span className='text-sm font-semibold text-text-strong'>
            책장에 먼저 놓을 소품
          </span>
          <RoomSelect
            className='min-h-11 text-sm'
            aria-label='책장에 먼저 놓을 소품'
            aria-describedby={shelfPreferenceHelp}
            value={shelfChoice?.id ?? ''}
            onChange={({ currentTarget: { value } }) => {
              onChange({ ...decor, shelf: isShelfTaste(value) ? value : null });
            }}
          >
            <option value=''>자동 배치</option>
            {shelfChoices.map(({ id, label }) => {
              const hidden = isRoomTasteHidden(decor, id);
              return (
                <option key={id} value={id} disabled={hidden}>
                  {hidden ? `${label} (빼둠)` : label}
                </option>
              );
            })}
          </RoomSelect>
          <span id={shelfPreferenceHelp} className='text-xs leading-relaxed text-text-subtle'>
            선택한 소품 하나의 책장 자리를 먼저 확보해요.
          </span>
        </label>
      )}
      <ul className='grid grid-cols-2 gap-2.5'>
        {kind === 'rewards'
          ? shownRewardGroups.map(([prop, variants]) => (
              <RewardCard
                key={prop}
                variants={variants}
                count={books.length}
                style={style}
                activeId={placed[variants[0].slot]?.id}
                onPlacementChange={onChange && (() => {
                  const { slot } = variants[0];
                  onChange(setRoomRewardHidden(decor, slot, !decor.hiddenRewards?.includes(slot)));
                })}
              />
            ))
          : earnedTastes.map(({ id, label, genre }) => {
              const hidden = isRoomTasteHidden(decor, id);
              return (
                <DecorCard
                  key={id}
                  name={label}
                  condition={`${genre} ${TASTE_THRESHOLD}권 완독으로 획득`}
                  location={TASTE_LOCATIONS[id]}
                  locked={false}
                  action={onChange && (
                    <PlacementButton
                      name={label}
                      placed={!hidden}
                      onClick={() => onChange(setRoomTasteHidden(decor, id, !hidden))}
                    />
                  )}
                >
                  <svg viewBox='0 0 48 26' className='size-full'>
                    <TasteProp id={id} cx={24} bottom={24} size={22} />
                  </svg>
                </DecorCard>
              );
            })}
      </ul>
    </section>
  );
};
