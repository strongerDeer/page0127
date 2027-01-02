import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { cn } from '@/shared/lib/utils';

import { getShellUser, SiteFooter } from '@/widgets/AppShell';
import { ShellUserCache } from '@/widgets/AppShell/ui/ShellUserCache';
import { Gnb, GnbNav } from '@/widgets/Gnb';
import { NewsProvider } from '@/widgets/news-notice';
import { getNewsStamps } from '@/widgets/news-notice/server';

type StandaloneShellProps = {
  loginHref: string;
  bodyClassName?: string;
  guest?: boolean;
  children: React.ReactNode;
};

// 각 도구가 자체 main과 배경을 유지하면서 공통 메뉴를 사용한다.
export const StandaloneShell = async ({
  loginHref,
  bodyClassName,
  guest = false,
  children,
}: StandaloneShellProps) => {
  const [user, news] = await Promise.all([
    guest ? null : getCurrentUser(),
    getNewsStamps(),
  ]);
  const shellUser = user ? await getShellUser(user) : null;

  return (
    <NewsProvider stamps={news}>
      <ShellUserCache user={shellUser} />
      <div className='group/activity flex min-h-svh flex-col'>
        <Gnb user={shellUser} loginHref={loginHref} />
        <div className={cn('flex-1', bodyClassName)}>{children}</div>
        <SiteFooter className='pb-[calc(3.5rem+env(safe-area-inset-bottom))] sm:pb-0' />
        <GnbNav
          mobile
          isLoggedIn={!!shellUser}
          username={shellUser?.username ?? null}
        />
      </div>
    </NewsProvider>
  );
};
