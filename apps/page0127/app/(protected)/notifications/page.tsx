import { Suspense } from 'react';

import { redirect } from 'next/navigation';

import { PageContainer, PageHeader } from '@repo/ui';

import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { BookLoading } from '@/shared/ui/BookLoading';

import { NotificationPage } from '@/features/notification/ui/NotificationPage';

import { readNotifications } from '../../api/_helpers/readNotifications';

/**
 * 알림 전체 목록 페이지
 * 경로: /notifications
 *
 * 학습 포인트:
 * - 모든 알림 표시 (드롭다운보다 더 많이)
 * - 페이지네이션
 * - 읽음/읽지 않음 필터
 */
async function FirstNotifications({ envelope }: { envelope?: string }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login?redirect=%2Fnotifications');
  const firstPage = await readNotifications({ userId: user.id }).catch(() => {
    console.warn('[notifications] 첫 조회 실패, 브라우저에서 재시도합니다.');
    return undefined;
  });
  return (
    <NotificationPage
      key={user.id + ':' + (envelope ?? 'list')}
      initialEnvelopeId={envelope}
      firstPage={firstPage}
      userId={user.id}
    />
  );
}

export default async function Notifications({
  searchParams,
}: {
  searchParams: Promise<{ envelope?: string }>;
}) {
  const { envelope } = await searchParams;
  return (
    <PageContainer className='space-y-6'>
      <PageHeader title='알림' />

      <Suspense
        fallback={
          <BookLoading label='알림을 불러오는 중…' className='py-12' delayed />
        }
      >
        <FirstNotifications envelope={envelope} />
      </Suspense>
    </PageContainer>
  );
}
