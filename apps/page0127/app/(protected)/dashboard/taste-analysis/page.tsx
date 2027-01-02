import { redirect } from 'next/navigation';

import { createClient } from '@/shared/config/supabase/server';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';

import { getProfile } from '@/entities/profile/api/getProfile';
import { getReaderRecommendations } from '@/entities/taste-analysis/api/getReaderRecommendations';

import { canAccessGrowingLibrary } from '@/features/growing-library/api/roomAccess';
import { analysisRoomPersonality } from '@/features/growing-library/model/roomPersonalityResult';
import { setRecommendationExcluded } from '@/features/taste-analysis/api/setRecommendationExcluded';
import { TasteAnalysisResult } from '@/features/taste-analysis/ui/TasteAnalysisResult';

/**
 * AI 독서 취향 분석 결과 페이지 (Server Component)
 *
 * 학습 포인트:
 * - 최신 분석 결과 조회
 * - 분석 결과가 없으면 대시보드로 리다이렉트
 */
const TasteAnalysisPage = async () => {
  const supabase = await createClient();

  // 현재 로그인한 사용자 정보 조회
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  const profile = await getProfile(user.id);
  if (!profile?.username) {
    redirect('/login');
  }

  // 최신 분석 결과 조회
  const { data: analysis, error: analysisError } = await supabase
    .from('taste_analyses')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (analysisError || !analysis) {
    redirect(`/${profile.username}`);
  }

  const { recommendations, exclusions, recommendationsFailed } =
    await getReaderRecommendations(supabase, user.id, analysis.id);

  // 성향 이력 — 상세 화면의 '취향의 변화' (서재 머리 카드에서 옮겨 왔다)
  const { data: history } = await supabase
    .from('taste_analyses')
    .select('id, personality_type, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  const analysisWithRecommendations = {
    ...analysis,
    recommendations,
  };

  return (
    <TasteAnalysisResult
      analysis={analysisWithRecommendations}
      onExclude={setRecommendationExcluded}
      exclusions={exclusions}
      recommendationsFailed={recommendationsFailed}
      username={profile.username}
      history={history ?? []}
      roomPreviewHref={
        analysisRoomPersonality(analysis.personality_type) &&
        (await canAccessGrowingLibrary(user))
          ? '/library/room?source=analysis'
          : undefined
      }
    />
  );
};

export default TasteAnalysisPage;
