import { redirect } from 'next/navigation';

import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { toPostLoginPath } from '@/shared/lib/auth/onboardingRedirect';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { getProfileResult } from '@/entities/profile/api/getProfile';
import { toDisplayName } from '@/entities/profile/model/displayName';

import { renderHomeScreen } from '@/widgets/home/ui/HomeScreen';

import type { Metadata } from 'next';

// 홈의 표준 주소 — 공유 링크의 ?from=share 같은 꼬리가 붙어도 한 페이지로 센다.
// (루트 레이아웃에 두면 모든 하위 페이지가 홈을 원본으로 가리키게 돼서 여기로 옮겼다)
// languages(hreflang): 한국어 판 하나뿐이라 자기 자신만 가리킨다. 판이 늘면 여기에 추가.
export const metadata: Metadata = {
  alternates: { canonical: '/', languages: { 'ko-KR': '/' } },
};

export default async function Home() {
  const user = await getCurrentUser();
  const lookup = user ? await getProfileResult(user.id) : null;
  const profile = lookup?.profile;
  const profileUnavailable = lookup?.ok === false;

  // 온보딩을 안 마친 사람은 아직 서재 주소가 없다 — 홈 버튼이 갈 곳이 없으니 온보딩부터
  if (lookup?.ok && (!profile?.username || !profile.onboarded_at)) {
    redirect(
      toPostLoginPath({
        username: profile?.username ?? null,
        onboardedAt: profile?.onboarded_at ?? null,
        next: null,
      })
    );
  }

  const member = profile?.username
    ? { username: profile.username, displayName: toDisplayName(profile) }
    : null;

  return renderHomeScreen({
    member,
    memberId: user?.id ?? null,
    profileUnavailable,
    demo: isDemoUser(user),
  });
}
