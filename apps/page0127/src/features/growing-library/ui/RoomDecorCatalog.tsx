'use client';

import { useId, useState } from 'react';

import { Check, Lock } from 'lucide-react';

import { RenderWhenNear } from '@/shared/ui/RenderWhenNear';

import { sceneAssets } from '../config/sceneAssets';
import { walnutPropImages } from '../config/walnutBookcase';
import {
  ROOM_REWARD_LOCATIONS,
  ROOM_REWARDS,
  type RoomReward,
} from '../model/milestones';
import {
  isRoomTasteHidden,
  ROOM_DESK_OPTIONS,
  type RoomDecor,
  roomDecorFor,
  setRoomTasteHidden,
} from '../model/roomDecor';
import { ROOM_STYLE_OPTIONS, type RoomStyle } from '../model/roomStyle';
import {
  isShelfTaste,
  TASTE_RULES,
  TASTE_THRESHOLD,
  tasteCounts,
  type TasteId,
} from '../model/tasteProps';
import { DeskLightFixture, deskLightGeometry } from './ReadingLights';
import { RoomFinishFilter } from './RoomFinishFilter';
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

type Props = {
  books: { category?: string | null; is_public?: boolean }[];
  decor?: RoomDecor;
  style: RoomStyle;
  onChange?: (decor: RoomDecor) => void;
  onPreviewGrowth?: (style: RoomStyle) => void;
  actions?: ReactNode;
};

const DecorCard = ({
  name,
  selectionName = name,
  condition,
  location,
  locked,
  selected,
  children,
  options,
  onSelect,
}: {
  name: string;
  selectionName?: string;
  condition: string;
  location: string;
  locked: boolean;
  selected?: boolean;
  children: ReactNode;
  options?: ReactNode;
  onSelect?: () => void;
}) => (
  <li className='flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-card'>
    <div
      aria-hidden='true'
      className='h-28 shrink-0 overflow-hidden bg-sunken/70 p-3'
    >
      <RenderWhenNear
        className='flex h-full items-center justify-center'
        placeholder={null}
        rootMargin='120px 0px'
      >
        {children}
      </RenderWhenNear>
    </div>
    <div className='flex flex-1 flex-col items-start gap-1 p-3'>
      <h3 className='text-sm font-semibold text-text-strong'>{name}</h3>
      {options}
      <p className='text-xs text-text-subtle'>{location}</p>
      <p className='flex items-center gap-1 text-xs text-text-subtle'>
        {locked && <Lock size={11} aria-hidden='true' />}
        {condition}
      </p>
      {onSelect && (
        <button
          type='button'
          aria-label={`${selectionName} 선택`}
          aria-pressed={selected}
          onClick={onSelect}
          className='mt-auto flex min-h-8 items-center gap-1 rounded-full border border-line px-2.5 text-xs text-text-body aria-pressed:border-primary aria-pressed:text-primary'
        >
          {selected && <Check size={12} aria-hidden='true' />}
          {selected ? '선택됨' : '이 소품 선택'}
        </button>
      )}
    </div>
  </li>
);

const RewardCard = ({
  variants,
  activeId,
  count,
  style,
  onSelect,
}: {
  variants: RoomReward[];
  activeId?: string;
  count: number;
  style: RoomStyle;
  onSelect?: (reward: RoomReward) => void;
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
      selectionName={name}
      condition={`${multiple ? `${name} · ` : ''}${locked ? `${reward.count}권에 열려요` : `완독 ${reward.count}권 보상`}`}
      location={ROOM_REWARD_LOCATIONS[slot]}
      locked={locked}
      selected={activeId === id}
      onSelect={onSelect && !locked ? () => onSelect(reward) : undefined}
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
  actions,
}: Props) => {
  const [kind, setKind] = useState<'rewards' | 'tastes'>('rewards');
  const [stylePreview, setStylePreview] = useState<RoomStyle>();
  const shownStyle = stylePreview ?? style;
  const placed = roomDecorFor(decor, books.length);
  const tastes = new Map(
    tasteCounts(books).map(({ id, count }) => [id, count])
  );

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
        <div
          className='flex gap-1.5'
          role='group'
          aria-label='소품 미리보기 테마'
        >
          {ROOM_STYLE_OPTIONS.map(({ id, label }) => (
            <button
              key={id}
              type='button'
              className={tab}
              aria-pressed={id === shownStyle}
              onClick={() => setStylePreview(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {onPreviewGrowth && (
        <button
          type='button'
          onClick={() => onPreviewGrowth(shownStyle)}
          className='flex min-h-10 w-full items-center justify-between rounded-lg border border-line bg-sunken/50 px-3 py-2 text-sm font-medium text-text-strong hover:border-primary'
        >
          <span>서재 성장 미리보기</span>
          <span className='text-xs text-text-subtle'>0–500권</span>
        </button>
      )}
      <p className='text-sm leading-relaxed text-text-subtle'>
        {kind === 'rewards'
          ? `완독 ${books.length.toLocaleString('ko-KR')}권. 같은 자리에 놓이는 소품은 하나씩 고를 수 있어요.`
          : '같은 분야를 3권 완독하면 열려요. 숨긴 소품은 여기서 다시 놓을 수 있어요.'}
      </p>
      {onChange && (
        <div
          className='flex flex-wrap items-center gap-1.5'
          role='group'
          aria-label='책상 구성'
        >
          <span className='mr-1 text-sm text-text-body'>책상 구성</span>
          {ROOM_DESK_OPTIONS.map(({ id, label }) => (
            <button
              key={id}
              type='button'
              className={tab}
              aria-pressed={(decor.deskSetup ?? 'reading') === id}
              onClick={() =>
                onChange({
                  ...decor,
                  deskSetup: id === 'computer' && decor.deskSetup === 'computer' ? 'reading' : id,
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {actions}
      {kind === 'tastes' && onChange && decor.shelf && (
        <button
          type='button'
          className='text-sm font-medium text-primary underline-offset-2 hover:underline'
          onClick={() => onChange({ ...decor, shelf: null })}
        >
          책장 여유 자리 자동 배치
        </button>
      )}
      <ul className='grid grid-cols-2 gap-2.5'>
        {kind === 'rewards'
          ? Array.from(rewardGroups, ([prop, variants]) => (
              <RewardCard
                key={prop}
                variants={variants}
                count={books.length}
                style={shownStyle}
                activeId={placed[variants[0].slot]?.id}
                onSelect={
                  onChange &&
                  (({ slot, id }) =>
                    onChange({
                      ...decor,
                      choices: { ...decor.choices, [slot]: id },
                    }))
                }
              />
            ))
          : TASTE_RULES.map(({ id, label, genre }) => {
              const count = tastes.get(id) ?? 0;
              const locked = count < TASTE_THRESHOLD;
              const hidden = isRoomTasteHidden(decor, id);
              return (
                <DecorCard
                  key={id}
                  name={label}
                  condition={`${genre} ${Math.min(count, TASTE_THRESHOLD)}/${TASTE_THRESHOLD}권`}
                  location={TASTE_LOCATIONS[id]}
                  locked={locked}
                  selected={!hidden && decor.shelf === id}
                  options={onChange && !locked && (
                    <button
                      type='button'
                      aria-label={`${label} ${hidden ? '다시 놓기' : '숨기기'}`}
                      className='min-h-8 rounded-md border border-line px-2 text-xs text-text-body hover:bg-sunken'
                      onClick={() => onChange(setRoomTasteHidden(decor, id, !hidden))}
                    >
                      {hidden ? '다시 놓기' : '숨기기'}
                    </button>
                  )}
                  onSelect={
                    onChange && !locked && !hidden && isShelfTaste(id)
                      ? () => onChange({ ...decor, shelf: id })
                      : undefined
                  }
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
