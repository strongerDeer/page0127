import { Suspense } from 'react';

import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import { MarkAdminDevice } from '@/shared/lib/analytics/MarkAdminDevice';

import { timeAdminStep } from '@/widgets/admin/lib/adminTiming';
import { AdminNav } from '@/widgets/admin/ui/AdminNav';
import { AdminNavWithBadges } from '@/widgets/admin/ui/AdminNavWithBadges';
import { MarkMembersSeen } from '@/widgets/admin/ui/MarkMembersSeen';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// 페이지 접근 게이트. 데이터 접근 게이트는 각 서버액션/쿼리에서 재확인한다.
export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  // 관리자 확인은 꼭 기다린다 — 통과 전에 메뉴·본문이 한 조각이라도 나가면 안 되는 보안 경계다
  await timeAdminStep('auth', assertAdmin);

  return (
    // 모바일(<md)은 메뉴를 위 가로 줄로 올린다 — 왼쪽 w-56 고정이면 390px 폭에서 본문이 130px 남짓이 된다
    <div className='page-width flex min-h-screen flex-col md:flex-row'>
      {/* assertAdmin 을 통과한 브라우저만 표시된다 — GA 전송 제외 */}
      <MarkAdminDevice />
      <MarkMembersSeen />
      <aside className='border-b border-line md:w-56 md:shrink-0 md:border-b-0 md:border-r'>
        <div className='border-b border-line px-4 py-3 text-sm font-medium md:py-4'>
          운영 콘솔
        </div>
        {/*
          메뉴 배지(신고·검수 대기·새 회원)는 따로 늦게 채운다(2026-12-08).
          여기서 await 하면 배지 조회가 끝날 때까지 HTML 이 안 나가 첫 접속이 흰 화면이었다.
          그동안은 배지 없는 같은 메뉴를 보여 줘서 자리가 흔들리지 않는다.
          레이아웃은 메뉴 이동 때 다시 그려지지 않아서, 숫자를 줄이는 서버 액션들이
          revalidatePath('/admin', 'layout') 을 부른다(그대로).
        */}
        <Suspense fallback={<AdminNav badges={{}} />}>
          <AdminNavWithBadges />
        </Suspense>
      </aside>
      {/* min-w-0: flex 자식은 기본 min-width:auto 라 넓은 표가 본문을 화면 밖으로 밀어낸다 */}
      <main className='min-w-0 flex-1 p-4 md:p-6'>{children}</main>
    </div>
  );
}

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};
