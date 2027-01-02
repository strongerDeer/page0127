import { NextRequest, NextResponse } from 'next/server';

import { createClient } from '@/shared/config/supabase/server';

import { getReaderRecommendations } from '@/entities/taste-analysis/api/getReaderRecommendations';

/**
 * 최신 독서 취향 분석 결과 조회 API
 *
 * 학습 포인트:
 * - 캐시된 분석 결과 조회
 * - 추천 제외 설정을 반영한 도서 조회
 *
 * GET /api/taste-analysis/latest
 */
export async function GET(_request: NextRequest) {
  try {
    // 1. 인증 확인
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: '로그인이 필요해요.' },
        { status: 401 }
      );
    }

    // 2. 최신 분석 결과 조회
    const { data: analysis, error: analysisError } = await supabase
      .from('taste_analyses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (analysisError) {
      if (analysisError.code === 'PGRST116') {
        // 분석 결과가 없음
        return NextResponse.json({ analysis: null });
      }
      console.error('분석 결과 조회 실패:', analysisError);
      return NextResponse.json(
        { error: '분석 결과를 불러올 수 없어요.' },
        { status: 500 }
      );
    }

    // 서재와 같은 제외 기준과 유형별 노출 상한을 사용한다.
    const { recommendations, recommendationsFailed } =
      await getReaderRecommendations(supabase, user.id, analysis.id);
    if (recommendationsFailed) {
      return NextResponse.json(
        { error: '추천 도서를 불러올 수 없어요.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      analysis: {
        ...analysis,
        recommendations,
      },
    });
  } catch (error) {
    console.error('분석 결과 조회 실패:', error);
    return NextResponse.json(
      { error: '분석 결과 조회 중 오류가 발생했어요.' },
      { status: 500 }
    );
  }
}
