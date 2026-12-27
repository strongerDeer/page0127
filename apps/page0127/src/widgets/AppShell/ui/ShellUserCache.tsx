'use client';

import { useLayoutEffect } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { userKeys } from '@/entities/user/model/queryKeys';

import type { ShellUser } from '../api/getShellUser';

export const shellKey = (id: string | null) =>
  [...userKeys.me(), 'shell', id] as const;
export const lastShellIdKey = [...userKeys.me(), 'last-shell-id'] as const;

// 서버에서 확인한 메뉴를 같은 탭의 다음 화면에 넘긴다. 로그아웃 시 함께 비워진다.
export const ShellUserCache = ({ user }: { user: ShellUser | null }) => {
  const client = useQueryClient();
  useLayoutEffect(() => {
    if (user) client.setQueryData(shellKey(user.userId), user);
    client.setQueryData(lastShellIdKey, user?.userId ?? null);
  }, [client, user]);
  return null;
};
