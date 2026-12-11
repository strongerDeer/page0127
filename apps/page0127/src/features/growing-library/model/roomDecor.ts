import {
  ROOM_REWARDS,
  type RoomReward,
  roomReward,
  type RoomRewardSlot,
} from './milestones';
import { isShelfTaste, type ShelfTasteId, unlockedTastes } from './tasteProps';

export const ROOM_DECOR_METADATA_KEY = 'growing_library_decor';

export const ROOM_DESK_OPTIONS = [
  { id: 'reading', label: '독서대' },
  { id: 'computer', label: '아이맥' },
] as const;

type RoomDeskSetup = (typeof ROOM_DESK_OPTIONS)[number]['id'];

export type RoomDecor = {
  choices: Partial<Record<RoomRewardSlot, string>>;
  shelf: ShelfTasteId | null;
  deskSetup?: RoomDeskSetup;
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
  const deskSetup =
    'deskSetup' in input
      ? ROOM_DESK_OPTIONS.find(({ id }) => id === input.deskSetup)?.id
      : undefined;
  return {
    choices,
    ...(deskSetup ? { deskSetup } : {}),
    shelf: 'shelf' in input && isShelfTaste(input.shelf) ? input.shelf : null,
  };
};

export const roomDecorFor = (decor: RoomDecor, books: number) => {
  const placed: Partial<Record<RoomRewardSlot, RoomReward>> = {};
  for (const reward of ROOM_REWARDS) {
    if (reward.count > books) break;
    if (!placed[reward.slot] || decor.choices[reward.slot] === reward.id) {
      placed[reward.slot] = reward;
    }
  }
  return placed;
};

/** Resolve eligibility from the current distinct completed books. */
export const eligibleRoomDecor = (
  decor: RoomDecor,
  completed: { category?: string | null }[]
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
