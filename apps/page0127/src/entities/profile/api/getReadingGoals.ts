import { createClient } from '@/shared/config/supabase/server';

import type { ReadingGoal } from '../types';

/**
 * 해마다 정한 독서 목표(reading_goals, 오래된 해부터).
 *
 * profiles.reading_goal 은 "지금 목표" 한 칸뿐이라 새 해 목표를 정하면 지난 목표가 덮였다.
 * 2026-11-24부터 profiles 트리거가 목표를 이 표에 해마다 한 행씩 남긴다 → 연도별 완독 추이에 겹쳐 그린다.
 * 목표 이력은 본인만 조회한다. 방문자용 현재 달성률과 별도다.
 * 안내를 띄우기 전에 조회 실패와 목표 없음은 구분한다.
 */
export const getReadingGoalHistory = async (
  userId: string
): Promise<ReadingGoal[] | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('reading_goals')
    .select('year, target')
    .eq('user_id', userId)
    .order('year');

  if (error) {
    console.error('연도별 목표 조회 실패:', error.message);
    return null;
  }
  return data;
};

/** 기록 화면에서는 조회 실패 시 목표선만 생략한다. */
export const getReadingGoals = async (userId: string): Promise<ReadingGoal[]> =>
  (await getReadingGoalHistory(userId)) ?? [];
