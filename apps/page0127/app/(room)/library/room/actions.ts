'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/shared/config/supabase/server';
import {
  DEMO_READ_ONLY_MESSAGE,
  isDemoUser,
} from '@/shared/lib/demo/demoAccount';

import { dedupeReadings } from '@/entities/book';

import {
  canAccessGrowingLibrary,
  ROOM_ACCESS_MESSAGE,
} from '@/features/growing-library/api/roomAccess';
import { writeRoomAppearance } from '@/features/growing-library/api/writeRoomAppearance';
import { readRoomAvatarLook } from '@/features/growing-library/model/roomAvatarLook';
import {
  eligibleRoomDecor,
  readRoomDecor,
} from '@/features/growing-library/model/roomDecor';
import { isRoomAvatar } from '@/features/growing-library/model/roomStyle';

import { getLibraryBooks } from '@/widgets/public-library/api/getLibraryBooks';

export const saveRoomDecorAction = async (input: unknown) => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: '다시 로그인해 주세요.' } as const;
  if (!(await canAccessGrowingLibrary(user)))
    return { ok: false, message: ROOM_ACCESS_MESSAGE } as const;
  if (isDemoUser(user))
    return { ok: false, message: DEMO_READ_ONLY_MESSAGE } as const;

  const decor = readRoomDecor(input);
  const completed = dedupeReadings(
    (await getLibraryBooks(user.id, false)).filter(
      ({ status }) => status === 'completed'
    )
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

  if (!(await writeRoomAppearance(user.id, { decor }))) {
    return {
      ok: false,
      message: '소품 배치를 저장하지 못했어요. 다시 시도해 주세요.',
    } as const;
  }

  revalidatePath('/library/room');
  return { ok: true } as const;
};

export async function saveRoomAvatarLookAction(input: unknown) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: '다시 로그인해 주세요.' } as const;
  if (!(await canAccessGrowingLibrary(user)))
    return { ok: false, message: ROOM_ACCESS_MESSAGE } as const;
  if (isDemoUser(user))
    return { ok: false, message: DEMO_READ_ONLY_MESSAGE } as const;

  if (
    !(await writeRoomAppearance(user.id, {
      avatar_look: readRoomAvatarLook(input),
    }))
  )
    return {
      ok: false,
      message: '아바타를 저장하지 못했어요. 다시 시도해 주세요.',
    } as const;

  revalidatePath('/library/room');
  return { ok: true } as const;
}

export const saveRoomAvatarAction = async (avatar: unknown) => {
  if (!isRoomAvatar(avatar))
    return { ok: false, message: '아바타를 다시 골라 주세요.' } as const;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: '다시 로그인해 주세요.' } as const;
  if (!(await canAccessGrowingLibrary(user)))
    return { ok: false, message: ROOM_ACCESS_MESSAGE } as const;
  if (isDemoUser(user))
    return { ok: false, message: DEMO_READ_ONLY_MESSAGE } as const;

  if (!(await writeRoomAppearance(user.id, { avatar })))
    return {
      ok: false,
      message: '아바타를 저장하지 못했어요. 다시 시도해 주세요.',
    } as const;

  revalidatePath('/library/room');
  return { ok: true } as const;
};
