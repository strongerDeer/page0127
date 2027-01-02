import { redirect } from 'next/navigation';

import { PageContainer } from '@repo/ui';

import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { getMyLibraryProgressVisibility } from '@/entities/profile/api/getLibraryAccess';
import { getProfile } from '@/entities/profile/api/getProfile';
import { isLibraryPrivacyEnabled } from '@/entities/profile/api/libraryPrivacyEnabled';
import { isOfficialUsername } from '@/entities/profile/model/officialLibrary';
import { isSearchIndexable } from '@/entities/profile/model/searchIndexable';

import { LinkedAccountsSection } from '@/features/auth/ui/LinkedAccountsSection';
import { ExportRecordsSection } from '@/features/book-export';
import { LibraryPrivacySetting } from '@/features/profile/ui/LibraryPrivacySetting';
import { LibraryProgressSetting } from '@/features/profile/ui/LibraryProgressSetting';
import { ProfileSettingsForm } from '@/features/profile/ui/ProfileSettingsForm';
import { SearchVisibilitySetting } from '@/features/profile/ui/SearchVisibilitySetting';
import { PushNotificationSection } from '@/features/push';
import { NudgeSettings } from '@/features/reading-nudge';

/**
 * 프로필 설정 페이지
 *
 * 학습 포인트:
 * - Server Component: 초기 데이터 페칭
 * - 사용자 인증 체크
 * - 프로필 정보 불러오기
 */
export default async function SettingsPage() {
  // 1. 사용자 인증 체크
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  // 2. 프로필 정보 불러오기
  const [profile, progressVisibility] = await Promise.all([
    getProfile(user.id),
    isDemoUser(user) ? null : getMyLibraryProgressVisibility(),
  ]);

  if (!profile) {
    return (
      <PageContainer>
        <p className='text-center text-muted-foreground'>
          프로필 정보를 불러올 수 없어요.
        </p>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <ProfileSettingsForm
        profile={profile}
        email={user.email ?? null}
        isDemo={isDemoUser(user)}
      >
        {/* 연결 목록은 브라우저에서 세션으로 읽는다 — 서버에서 미리 받아 내리면
            연결/해제 직후 값이 어긋난다.
            위치는 '내 계정' 아래, '계정 삭제' 위다 (ProfileSettingsForm 참조) */}
        <LinkedAccountsSection isDemo={isDemoUser(user)} />
        {/* 이 기기에서 잠금화면 알림 받기 — 기기마다 따로 켠다 */}
        <PushNotificationSection />
        <NudgeSettings userId={user.id} />
        {!isDemoUser(user) && !isOfficialUsername(profile.username) &&
          (isLibraryPrivacyEnabled() || profile.library_is_private) && (
          <LibraryPrivacySetting initialValue={profile.library_is_private === true} />
        )}
        {progressVisibility && <LibraryProgressSetting initial={progressVisibility} />}
        {/* 공개 서재를 검색 결과에 올릴지 — 기본 켜짐, 끄면 noindex·sitemap 제외 */}
        <SearchVisibilitySetting initialValue={isSearchIndexable(profile)} />
        {/* 계정 삭제 바로 위 — 지우기 전에 받아 둘 수 있게 */}
        <ExportRecordsSection />
      </ProfileSettingsForm>
    </PageContainer>
  );
}
