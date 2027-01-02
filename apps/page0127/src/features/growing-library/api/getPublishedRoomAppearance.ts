import { cache } from 'react';

import { createAdminClient } from '@/shared/config/supabase/admin';

import { parseRoomAppearance } from '../model/roomAppearance';

import type { SupabaseClient } from '@supabase/supabase-js';

import 'server-only';

export const getPublishedRoomAppearance = cache(
  async (ownerId: string, ownerClient?: SupabaseClient) => {
    try {
      // Visitors reach this read only after the server resolves the room's profile.
      const client = ownerClient ?? createAdminClient();
      const { data, error } = await client
        .from('room_appearance')
        .select('style, avatar, avatar_look, decor')
        .eq('user_id', ownerId)
        .maybeSingle();
      if (!error) return parseRoomAppearance(data);
      console.error('서재 꾸미기 조회 실패:', error.code);
    } catch {
      // A failed appearance read should leave the room usable with its defaults.
    }
    // null은 조회에 성공했지만 아직 아바타가 없는 경우다. 조회 실패 시 시작 안내를 띄우지 않는다.
    return { ...parseRoomAppearance(), avatar: undefined };
  }
);
