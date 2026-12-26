'use client';
import { LogOut } from 'lucide-react';

import { useLogout } from '@/features/auth/api/useLogout';

import { useUnseenNews } from '@/widgets/news-notice';
export const LogoutButton = () => {
  const { logout } = useLogout();
  return (
    <button
      type='button'
      className='flex min-h-11 items-center gap-2 text-sm text-text-subtle hover:underline'
      onClick={() => logout()}
    >
      <LogOut strokeWidth={1.8} aria-hidden className='size-4 text-primary' />
      로그아웃
    </button>
  );
};
export const UpdatesCount = () => {
  const { updates } = useUnseenNews();
  return updates > 0 ? (
    <span className='text-xs text-destructive'>새 소식 {updates}</span>
  ) : null;
};
