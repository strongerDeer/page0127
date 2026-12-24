import { notFound, redirect } from 'next/navigation';

import { createClient } from '@/shared/config/supabase/server';
import { ONBOARDING_PATH } from '@/shared/lib/auth/onboardingRedirect';

import { getProfile } from '@/entities/profile/api/getProfile';

import { canAccessGrowingLibrary } from '@/features/growing-library/api/roomAccess';
import { cityWindowPlace } from '@/features/growing-library/config/backgrounds';
import { publicRoomPath } from '@/features/growing-library/model/roomPath';
import { isRoomResultSource } from '@/features/growing-library/model/roomPersonalityResult';

import { RoomScreen } from '../../_room/RoomScreen';

import type { Metadata } from 'next';

type Props = {
  searchParams: Promise<{
    source?: string | string[];
    u?: string | string[];
    decor?: string | string[];
    placedBook?: string | string[];
    firstBook?: string | string[];
    window?: string | string[];
  }>;
};

/**
 * 내 자라는 서재 — 로그인 회원 전용(미들웨어 protectedRoutes 가 비로그인을 로그인으로 보낸다).
 * 남의 방은 /아이디/room 공개 주소로 옮겼다(2026-12-24). 예전 ?u= 링크는 그쪽으로 넘긴다.
 */
const GrowingLibraryRoomPage = async ({ searchParams }: Props) => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { source, u, decor, placedBook, firstBook, window } =
    await searchParams;
  const windowCity = cityWindowPlace(window);
  const username = typeof u === 'string' ? u.trim() : '';
  if (!user || !(await canAccessGrowingLibrary(user))) notFound();

  const viewer = await getProfile(user.id);
  if (username && username !== viewer?.username) {
    const visit = publicRoomPath(username);
    redirect(windowCity ? `${visit}?window=${windowCity}` : visit);
  }

  if (!viewer?.username || !viewer.onboarded_at) {
    const roomSearch = new URLSearchParams();
    if (isRoomResultSource(source)) roomSearch.set('source', source);
    if (decor === '1') roomSearch.set('decor', '1');
    if (windowCity) roomSearch.set('window', windowCity);
    const roomQuery = roomSearch.toString();
    const roomPath = roomQuery ? `/library/room?${roomQuery}` : '/library/room';
    redirect(`${ONBOARDING_PATH}?next=${encodeURIComponent(roomPath)}`);
  }

  return (
    <RoomScreen
      viewer={user}
      viewerProfile={viewer}
      profile={viewer}
      source={source}
      decor={decor}
      placedBook={placedBook}
      firstBook={firstBook}
      windowCity={windowCity}
    />
  );
};

export default GrowingLibraryRoomPage;

export const metadata: Metadata = {
  title: '자라는 서재 | page0127.',
  robots: { index: false, follow: true },
};
