import {
  analysisRoomPersonality,
  type RoomPersonalityResult,
  roomPersonalityType,
  type RoomResultSource,
} from '../model/roomPersonalityResult';

import type { createClient } from '@/shared/config/supabase/server';

import 'server-only';

export const getRoomPersonalityResult = async (
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  source: RoomResultSource
): Promise<RoomPersonalityResult | null> => {
  const { data, error } = await supabase
    .from(source === 'test' ? 'taste_test_results' : 'taste_analyses')
    .select(
      source === 'test'
        ? 'id,type_slug,created_at'
        : 'id,personality_type,created_at'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error('서재 성향 결과 조회 실패:', source, error.code);
    return null;
  }
  if (!data) return null;

  const type =
    'type_slug' in data
      ? roomPersonalityType(data.type_slug)
      : analysisRoomPersonality(data.personality_type);
  if (!type) return null;

  return {
    id: data.id,
    source,
    slug: type.id,
    name: type.name,
    createdAt: data.created_at,
    ...('family' in type &&
      typeof type.family === 'string' && { family: type.family }),
  };
};
