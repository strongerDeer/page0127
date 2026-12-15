import { createClient } from '@/shared/config/supabase/server';

import { getPastSelfHistory } from '@/entities/book';
import { getFollowingLeague, getReadingSocial } from '@/entities/follow';

import { getRecommendedReaders } from '@/features/user/api/getRecommendedReaders';

import { LiveReadingLeague } from './LiveReadingLeague';

import type { PastSelfHistory } from '@/entities/book';
import type { FollowingLeague, ReadingSocial } from '@/entities/follow';

export const ReadingLeagueSection = async ({
  currentUserId,
}: {
  currentUserId: string;
}) => {
  let initialData: FollowingLeague | undefined;
  let initialSocial: ReadingSocial | undefined;
  let initialHistory: PastSelfHistory | undefined;
  const supabase = await createClient();
  try {
    initialData = await getFollowingLeague(supabase, currentUserId);
  } catch {
    // DB 반영 전이나 일시 장애에도 활동 피드는 남기고, 브라우저에서 재시도한다.
    console.warn(
      '[reading-league] 집계 조회 실패. 마이그레이션 반영 여부와 DB 연결을 확인해 주세요.'
    );
  }
  const recommendedReaders =
    initialData && initialData.readers.length <= 3
      ? getRecommendedReaders(currentUserId).catch(() => [])
      : [];
  if (initialData && initialData.readers.length > 1) {
    try {
      initialSocial = await getReadingSocial(supabase, currentUserId);
    } catch {
      console.warn('[reading-social] 장르·취향 집계 조회 실패');
    }
  } else if (initialData?.readers.length === 1) {
    try {
      initialHistory = await getPastSelfHistory(supabase, currentUserId);
    } catch {
      console.warn('[past-self] 지난 독서 기록 조회 실패');
    }
  }
  return (
    <LiveReadingLeague
      currentUserId={currentUserId}
      initialData={initialData}
      initialSocial={initialSocial}
      initialHistory={initialHistory}
      recommendedReaders={await recommendedReaders}
    />
  );
};
