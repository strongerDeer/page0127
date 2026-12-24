'use client';

import { createContext, useContext, useEffect } from 'react';

import { setGaVisitorType } from '@/shared/lib/analytics/visitorType';

import { useCurrentUser } from '../hooks/useCurrentUser';

// useCurrentUser 훅의 반환 타입에서 data 부분만 추출
type CurrentUser = { id: string; email: string } | null | undefined;

type CurrentUserContextType = {
  currentUser: CurrentUser;
  isLoading: boolean;
};

// null 초기값: Provider 밖에서 사용하면 에러
const CurrentUserContext = createContext<CurrentUserContextType | null>(null);

// 커스텀 훅 — null 체크를 한 곳에서 처리
export const useCurrentUserContext = () => {
  const ctx = useContext(CurrentUserContext);
  if (!ctx) throw new Error('CurrentUserProvider 밖에서 사용 불가');
  return ctx;
};

type CurrentUserProviderProps = {
  children: React.ReactNode;
};

// React Query의 useCurrentUser를 한 번만 호출해 트리 전체에 공급
// → 각 컴포넌트가 개별로 호출할 필요 없음, prop drilling 제거
// FSD: 사용자 도메인의 컨텍스트이므로 entities/user에 위치
export const CurrentUserProvider = ({ children }: CurrentUserProviderProps) => {
  const { data: currentUser, isLoading } = useCurrentUser();

  // 쿠키는 있었지만 세션이 만료된 경우 — 첫 페인트 전 표시(data-auth)를 지워 손님 블록을 되살린다.
  // 로그인 확인 결과와 표시를 맞추는 외부(DOM) 동기화라 effect 에서 한다. AUTH_HINT_SCRIPT 참고
  // GA 의 회원·손님 표시(visitor_type)도 확인 결과로 고쳐 단다 — ga-init 은 쿠키만 보고 정했다.
  useEffect(() => {
    if (currentUser === undefined) return;
    if (currentUser === null) {
      document.documentElement.removeAttribute('data-auth');
    }
    setGaVisitorType(currentUser !== null);
  }, [currentUser]);

  return (
    // React 19: <Context>를 그대로 Provider로 사용 (.Provider 생략)
    <CurrentUserContext value={{ currentUser, isLoading }}>
      {children}
    </CurrentUserContext>
  );
};
