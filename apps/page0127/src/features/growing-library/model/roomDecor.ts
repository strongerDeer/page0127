import {
  ROOM_REWARD_LOCATIONS,
  ROOM_REWARDS,
  type RoomReward,
  roomReward,
  type RoomRewardSlot,
} from './milestones';
import {
  isShelfTaste,
  isTaste,
  type ShelfTasteId,
  type TasteId,
  unlockedTastes,
} from './tasteProps';

import type { DeskSetup, PropVisibility } from './props';

export const ROOM_DECOR_METADATA_KEY = 'growing_library_decor';

export const ROOM_DESK_OPTIONS = [
  { id: 'reading', label: '독서대' },
  { id: 'computer', label: '아이맥 세트' },
  { id: 'ebook', label: '전자책' },
] as const satisfies readonly { id: DeskSetup; label: string }[];

export type ShelfOrder = 'completed' | 'category' | 'series';

export const isShelfOrder = (value: unknown): value is ShelfOrder =>
  value === 'completed' || value === 'category' || value === 'series';

export type RoomDecor = {
  shelfOrder?: ShelfOrder;
  choices: Partial<Record<RoomRewardSlot, string>>;
  /** Kept for compatibility with settings saved before automatic placement. */
  shelf: ShelfTasteId | null;
  deskSetup?: DeskSetup;
  hiddenTastes?: TasteId[];
  hiddenRewards?: RoomRewardSlot[];
};

export const readRoomDecor = (value: unknown): RoomDecor => {
  const input = value && typeof value === 'object' ? value : {};
  const choices: RoomDecor['choices'] = {};
  if (
    'choices' in input &&
    input.choices &&
    typeof input.choices === 'object'
  ) {
    for (const [slot, id] of Object.entries(input.choices)) {
      const reward = typeof id === 'string' ? roomReward(id) : undefined;
      if (reward && reward.slot === slot) choices[reward.slot] = reward.id;
    }
  }
  const savedDeskSetup = 'deskSetup' in input ? input.deskSetup : undefined;
  const deskSetup =
    savedDeskSetup === 'none'
      ? 'none'
      : savedDeskSetup === 'keyboard' || savedDeskSetup === 'mouse'
        ? 'computer'
        : ROOM_DESK_OPTIONS.find(({ id }) => id === savedDeskSetup)?.id;
  const hiddenTastes =
    'hiddenTastes' in input && Array.isArray(input.hiddenTastes)
      ? [...new Set(input.hiddenTastes.filter(isTaste))]
      : [];
  const hiddenRewards =
    'hiddenRewards' in input && Array.isArray(input.hiddenRewards)
      ? [...new Set(input.hiddenRewards.filter(isRoomRewardSlot))]
      : [];
  return {
    choices,
    ...('shelfOrder' in input && isShelfOrder(input.shelfOrder)
      ? { shelfOrder: input.shelfOrder }
      : {}),
    ...(hiddenRewards.length ? { hiddenRewards } : {}),
    ...(hiddenTastes.length ? { hiddenTastes } : {}),
    ...(deskSetup ? { deskSetup } : {}),
    shelf: 'shelf' in input && isShelfTaste(input.shelf) ? input.shelf : null,
  };
};

const isRoomRewardSlot = (value: unknown): value is RoomRewardSlot =>
  typeof value === 'string' && Object.hasOwn(ROOM_REWARD_LOCATIONS, value);

export const setRoomRewardHidden = (
  decor: RoomDecor,
  slot: RoomRewardSlot,
  hide: boolean
): RoomDecor => {
  const { hiddenRewards, ...rest } = decor;
  const next = new Set(hiddenRewards);
  if (hide) next.add(slot);
  else next.delete(slot);
  return next.size ? { ...rest, hiddenRewards: [...next] } : rest;
};

export const hiddenRoomRewardProps = (decor?: RoomDecor): PropVisibility =>
  Object.fromEntries(
    ROOM_REWARDS.filter(({ slot }) => decor?.hiddenRewards?.includes(slot)).map(
      ({ prop }) => [prop, false]
    )
  );

export const isRoomTasteHidden = (decor: RoomDecor | undefined, id: TasteId) =>
  decor?.hiddenTastes?.includes(id) ?? false;

export const setRoomTasteHidden = (
  decor: RoomDecor | undefined,
  id: TasteId,
  hide: boolean
): RoomDecor => {
  const current = decor ?? { choices: {}, shelf: null };
  const { hiddenTastes, ...rest } = current;
  const next = new Set(hiddenTastes);
  if (hide) next.add(id);
  else next.delete(id);
  return next.size ? { ...rest, hiddenTastes: [...next] } : rest;
};

export const roomDecorFor = (
  decor: RoomDecor,
  books: number,
  rewards = ROOM_REWARDS
) => {
  const placed: Partial<Record<RoomRewardSlot, RoomReward>> = {};
  for (const reward of rewards) {
    if (reward.count > books) break;
    if (decor.hiddenRewards?.includes(reward.slot)) continue;
    if (!placed[reward.slot] || decor.choices[reward.slot] === reward.id) {
      placed[reward.slot] = reward;
    }
  }
  return placed;
};

/** Resolve eligibility from the current distinct completed books. */
export const eligibleRoomDecor = (
  decor: RoomDecor,
  completed: { category?: string | null; is_public?: boolean }[]
): RoomDecor => ({
  ...decor,
  choices: Object.fromEntries(
    Object.entries(decor.choices).filter(([_, id]) => {
      const reward = roomReward(id);
      return reward && reward.count <= completed.length;
    })
  ),
  shelf:
    decor.shelf &&
    unlockedTastes(completed).some(({ id }) => id === decor.shelf)
      ? decor.shelf
      : null,
});
