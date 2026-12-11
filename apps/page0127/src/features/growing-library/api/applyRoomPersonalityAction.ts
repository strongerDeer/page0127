'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/shared/config/supabase/server';
import {
  DEMO_READ_ONLY_MESSAGE,
  isDemoUser,
} from '@/shared/lib/demo/demoAccount';

import {
  isRoomResultSource,
  ROOM_PERSONALITY_METADATA_KEY,
  roomPersonalityType,
} from '../model/roomPersonalityResult';
import { getRoomPersonalityResult } from './getRoomPersonalityResult';
import { canAccessGrowingLibrary, ROOM_ACCESS_MESSAGE } from './roomAccess';

export const applyRoomPersonalityAction = async (
  source: unknown,
  resultId: unknown,
  slug: unknown
) => {
  if (
    !isRoomResultSource(source) ||
    typeof resultId !== 'string' ||
    !roomPersonalityType(slug)
  ) {
    return { ok: false, message: '미리볼 성향을 다시 골라 주세요.' } as const;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: '다시 로그인해 주세요.' } as const;
  if (!(await canAccessGrowingLibrary(user)))
    return { ok: false, message: ROOM_ACCESS_MESSAGE } as const;
  if (isDemoUser(user))
    return { ok: false, message: DEMO_READ_ONLY_MESSAGE } as const;

  const current = await getRoomPersonalityResult(supabase, user.id, source);
  if (current?.id !== resultId || current.slug !== slug) {
    revalidatePath('/library/room');
    return {
      ok: false,
      message: '최근 결과를 다시 확인하고 미리보기에서 적용해 주세요.',
    } as const;
  }

  const { error } = await supabase.auth.updateUser({
    data: {
      [ROOM_PERSONALITY_METADATA_KEY]: {
        slug: current.slug,
        appliedAt: new Date().toISOString(),
      },
    },
  });
  if (error) {
    console.error('서재 성향 저장 실패:', error.code);
    return {
      ok: false,
      message: '성향을 저장하지 못했어요. 다시 시도해 주세요.',
    } as const;
  }

  revalidatePath('/library/room');
  return { ok: true } as const;
};
