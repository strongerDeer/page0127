'use client';

import { usePathname } from 'next/navigation';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { bookLoginHref } from '@/shared/lib/auth/loginContext';

import { useCurrentUserContext } from '@/entities/user/providers/CurrentUserProvider';

import { AppShellLayout } from './AppShellLayout';
import { lastShellIdKey, shellKey } from './ShellUserCache';

import type { ShellUser } from '../api/getShellUser';
import type { NewsStamp } from '@/widgets/news-notice';

/**
 * 서버에서 로그인을 읽지 않는 셸 — CDN 에 미리 만들어 두는(ISR) 공개 페이지용.
 *
 * (public) 레이아웃은 서버에서 getCurrentUser() 로 쿠키를 읽는다. 쿠키를 읽으면 Next 는
 * 그 페이지를 "사람마다 다르다"고 보고 캐시하지 않아서, 봇이 한 번 들를 때마다 서버 함수가 돌았다
 * (2026-11-11 Vercel Fluid Active CPU 한도 초과).
 *
 * 여기서는 같은 AppShellLayout 을 쓰되 사용자 정보를 브라우저에서 채운다.
 * 1. CurrentUserProvider 가 세션 쿠키가 있으면 /api/auth/me 로 로그인 여부를 확인한다
 * 2. 서버에서 받은 프로필이 없거나 오래된 회원만 /api/auth/shell 로 사진·이름을 받는다 (비로그인은 추가 호출 없음)
 * 3. 확인 중에는 서재와 계정 자리만 확보해 방문자 메뉴가 잠깐 보이지 않게 한다
 */
export const ClientAppShellLayout = ({
  news,
  children,
}: {
  /** 최근 소식 — 로그인과 상관없는 공용 값이라 서버 레이아웃이 읽어 넘긴다(ISR 그대로) */
  news: NewsStamp[];
  children: React.ReactNode;
}) => {
  const pathname = usePathname();
  const { currentUser, isLoading } = useCurrentUserContext();

  const client = useQueryClient();
  // 최초 세션 조회 중에만 직전 서버 화면을 참고한다. 로그아웃(null)과 계정 변경은 즉시 반영한다.
  const id = isLoading
    ? client.getQueryData<string | null>(lastShellIdKey)
    : (currentUser?.id ?? null);
  const { data: shellUser, isLoading: loadingShell } = useQuery({
    queryKey: shellKey(id ?? null),
    queryFn: async () => {
      const { apiClient } = await import('@/shared/api/client');
      const { data } = await apiClient.get<ShellUser | null>('/auth/shell');
      return data?.userId === id ? data : null;
    },
    enabled: !!currentUser,
    staleTime: 1000 * 60 * 5,
  });

  return (
    <AppShellLayout
      pending={
        id === undefined || (!!id && !shellUser && (isLoading || loadingShell))
      }
      loginHref={bookLoginHref(pathname)}
      user={id ? (shellUser ?? null) : null}
      news={news}
    >
      {children}
    </AppShellLayout>
  );
};
