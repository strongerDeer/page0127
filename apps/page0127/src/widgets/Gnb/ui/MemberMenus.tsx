'use client';

import dynamic from 'next/dynamic';

// 로그인한 사용자에게만 필요한 알림과 프로필 메뉴. 로드 중에도 버튼 자리는 유지한다.
export const NotificationDropdown = dynamic(
  () =>
    import('@/features/notification/ui/NotificationDropdown').then(
      (m) => m.NotificationDropdown
    ),
  { loading: () => <span aria-hidden className='size-9' /> }
);
export const ProfileDropdown = dynamic(
  () =>
    import('@/features/profile/ui/ProfileDropdown').then(
      (m) => m.ProfileDropdown
    ),
  { loading: () => <span aria-hidden className='block size-10' /> }
);
