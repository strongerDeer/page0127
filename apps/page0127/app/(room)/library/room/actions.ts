'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/shared/config/supabase/server';
import {
  DEMO_READ_ONLY_MESSAGE,
  isDemoUser,
} from '@/shared/lib/demo/demoAccount';

import { dedupeReadings } from '@/entities/book';

import { getPublishedRoomAppearance } from '@/features/growing-library/api/getPublishedRoomAppearance';
import {
  canAccessGrowingLibrary,
  ROOM_ACCESS_MESSAGE,
} from '@/features/growing-library/api/roomAccess';
import { writeRoomAppearance } from '@/features/growing-library/api/writeRoomAppearance';
import { FIRST_RELEASE_ROOM_REWARDS } from '@/features/growing-library/model/milestones';
import {
  readRoomAvatarLook,
  RELEASED_HAIR_COLORS,
  RELEASED_HAIRSTYLES,
} from '@/features/growing-library/model/roomAvatarLook';
import {
  eligibleRoomDecor,
  isShelfOrder,
  readRoomDecor,
} from '@/features/growing-library/model/roomDecor';
import { isRoomAvatar, isRoomStyle } from '@/features/growing-library/model/roomStyle';

import { getLibraryBooks } from '@/widgets/public-library/api/getLibraryBooks';

import type { RoomSettingsChanges } from '@/features/growing-library/model/roomAppearance';

export const saveRoomSettingsAction = async (input: RoomSettingsChanges) => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: '다시 로그인해 주세요.' } as const;
  if (!(await canAccessGrowingLibrary(user)))
    return { ok: false, message: ROOM_ACCESS_MESSAGE } as const;
  if (isDemoUser(user))
    return { ok: false, message: DEMO_READ_ONLY_MESSAGE } as const;

  if (!input || typeof input !== 'object' ||
      (input.style === undefined && !input.avatar && !input.decor && input.shelfOrder === undefined)) {
    return { ok: false, message: '변경할 항목을 선택해 주세요.' } as const;
  }
  const { style, avatar, shelfOrder } = input;
  if (shelfOrder !== undefined && !isShelfOrder(shelfOrder))
    return { ok: false, message: '책장 정렬을 다시 골라 주세요.' } as const;
  if (style !== undefined && !isRoomStyle(style))
    return { ok: false, message: '서재 스타일을 다시 골라 주세요.' } as const;
  if (avatar !== undefined && !isRoomAvatar(avatar?.gender))
    return { ok: false, message: '아바타를 다시 골라 주세요.' } as const;

  const decor = input.decor && readRoomDecor(input.decor);
  // 완독 조건을 충족해도 현재 목록 밖의 변형은 이미 저장된 경우에만 유지한다.
  const deferredChoices = Object.values(decor?.choices ?? {}).filter(
    (id) => !FIRST_RELEASE_ROOM_REWARDS.some((reward) => reward.id === id)
  );
  const savedAppearance = avatar || decor || shelfOrder
    ? await getPublishedRoomAppearance(user.id, supabase)
    : null;
  if (savedAppearance && savedAppearance.avatar === undefined)
    return { ok: false, message: '기존 서재 설정을 불러오지 못했어요. 다시 시도해 주세요.' } as const;
  if (savedAppearance && deferredChoices.some(
    (id) => !Object.values(savedAppearance.decor.choices).includes(id)
  ))
    return { ok: false, message: '아직 선택할 수 없는 소품이에요.' } as const;

  // 이번 공개에서는 헤어만 변경한다. 이전에 저장한 의상·헤드폰은 누락돼도 보존한다.
  const current = savedAppearance?.avatarLook;
  const look = avatar && current && readRoomAvatarLook({
    ...current,
    ...avatar.look,
    hair: { ...current.hair, ...avatar.look?.hair },
    hairColor: { ...current.hairColor, ...avatar.look?.hairColor },
  });
  if (look && current && (
    look.outfit !== current.outfit ||
    look.outfitColor !== current.outfitColor ||
    look.headphones !== current.headphones
  ))
    return { ok: false, message: '지금은 헤어스타일과 머리색만 변경할 수 있어요.' } as const;

  // 선택하지 않은 쪽의 외형도 함께 저장되므로 남녀 모두 검사한다.
  if (look && current) {
    for (const gender of ['woman', 'man'] as const) {
      if (
        look.hair[gender] !== current.hair[gender] &&
        !RELEASED_HAIRSTYLES[gender].some(({ id }) => id === look.hair[gender])
      )
        return { ok: false, message: '아직 선택할 수 없는 헤어스타일이에요.' } as const;
      if (
        look.hairColor[gender] !== current.hairColor[gender] &&
        !RELEASED_HAIR_COLORS.some(({ id }) => id === look.hairColor[gender])
      )
        return { ok: false, message: '아직 선택할 수 없는 머리색이에요.' } as const;
    }
  }

  if (decor) {
    const books = await getLibraryBooks(user.id, false);
    if (books === null) {
      return {
        ok: false,
        message: '책 목록을 불러오지 못했어요. 다시 적용해 주세요.',
      } as const;
    }
    const completed = dedupeReadings(
      books.filter(({ status }) => status === 'completed')
    );
    const allowed = eligibleRoomDecor(decor, completed);
    if (
      Object.keys(allowed.choices).length !== Object.keys(decor.choices).length ||
      allowed.shelf !== decor.shelf
    ) {
      return {
        ok: false,
        message: '아직 사용할 수 없는 소품이 있어요. 목록을 새로고침해 주세요.',
      } as const;
    }
  }

  // 정렬만 바꿀 때는 저장된 소품을 그대로 두고, 소품을 바꿀 때도 최신 정렬을 보존한다.
  const order = shelfOrder ?? savedAppearance?.decor.shelfOrder;
  const nextDecor = decor ?? (shelfOrder ? savedAppearance?.decor : undefined);

  // 변경된 탭만 한 번에 저장한다. 검증이 실패하면 어느 탭도 반영하지 않는다.
  const saved = await writeRoomAppearance(user.id, {
    ...(style && { style }),
    ...(avatar && look && {
      avatar: avatar.gender,
      avatar_look: look,
    }),
    ...(nextDecor && { decor: { ...nextDecor, ...(order && { shelfOrder: order }) } }),
  });
  if (!saved) {
    return {
      ok: false,
      message: '서재를 저장하지 못했어요. 다시 적용해 주세요.',
    } as const;
  }

  revalidatePath('/library/room');
  return { ok: true } as const;
};
