'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/shared/config/supabase/server';
import {
  DEMO_READ_ONLY_MESSAGE,
  isDemoUser,
} from '@/shared/lib/demo/demoAccount';

import { isRoomStyle } from '../model/roomStyle';
import { canAccessGrowingLibrary, ROOM_ACCESS_MESSAGE } from './roomAccess';
import { writeRoomAppearance } from './writeRoomAppearance';

export const applyRoomStyleAction = async (style: unknown) => {
  if (!isRoomStyle(style))
    return { ok: false, message: '서재 스타일을 다시 골라 주세요.' } as const;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: '다시 로그인해 주세요.' } as const;
  if (!(await canAccessGrowingLibrary(user)))
    return { ok: false, message: ROOM_ACCESS_MESSAGE } as const;
  if (isDemoUser(user))
    return { ok: false, message: DEMO_READ_ONLY_MESSAGE } as const;

  if (!(await writeRoomAppearance(user.id, { style })))
    return {
      ok: false,
      message: '스타일을 저장하지 못했어요. 다시 시도해 주세요.',
    } as const;

  revalidatePath('/library/room');
  return { ok: true } as const;
};
