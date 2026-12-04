import { createClient } from '@/shared/config/supabase/server';

import 'server-only';

export type MyTasteTestResult = {
  id: string;
  slug: string;
  answers: string;
  isPublic: boolean;
  createdAt: string;
};

/**
 * 내 성향 테스트 기록 최신순 — 로그인 사용자만, 비로그인·실패면 빈 목록.
 * RLS 가 본인 줄만 돌려주지만, user_id 도 같이 걸어 인덱스(user_id, created_at desc)를 탄다.
 */
export const getMyTasteTestResults = async (
  limit = 5
): Promise<MyTasteTestResult[]> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('taste_test_results')
    .select('id, type_slug, answers, is_public, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    console.error('성향 테스트 기록 읽기 실패:', error.message);
    return [];
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    slug: row.type_slug,
    answers: row.answers,
    isPublic: row.is_public,
    createdAt: row.created_at,
  }));
};
