import { queryOptions } from '@tanstack/react-query';

import { hasAuthCookie } from '@/shared/lib/auth/hasAuthCookie';

import { userKeys } from '../model/queryKeys';

type CurrentUser = { id: string; email: string };

export const currentUserQueryOptions = () =>
  queryOptions({
    queryKey: userKeys.me(),
    queryFn: async (): Promise<CurrentUser | null> => {
      if (typeof document !== 'undefined') {
        const cookieNames = document.cookie
          .split(';')
          .map((cookie) => cookie.trim().split('=', 1)[0] ?? '');
        // 세션이 없는 방문자는 공개 페이지를 읽는 데 로그인 확인 요청이 필요 없다.
        if (!hasAuthCookie(cookieNames)) return null;
      }

      const { apiClient } = await import('@/shared/api/client');
      const { data } = await apiClient.get<
        CurrentUser | { data: CurrentUser | null } | null
      >('/auth/me');
      // 네트워크 오류나 503은 전파해 마지막으로 확인한 사용자를 캐시에 유지한다.
      if (data === null) return null;
      return 'data' in data ? data.data : data;
    },
    staleTime: 1000 * 60 * 5,
    retry: 1,
    retryDelay: 1000,
    // iOS suspends background PWAs; recheck even when the last result is "fresh".
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    throwOnError: false,
  });
