import { Suspense } from 'react';

import { redirect } from 'next/navigation';

import { Button, ErrorBoundary, PageContainer, PageHeader } from '@repo/ui';
import { UserRoundSearch } from 'lucide-react';

import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { BookLoading } from '@/shared/ui/BookLoading';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { ACTIVITY_PAGE_SIZE } from '@/entities/activity/model/pageSize';

import { ActivityFeed } from '@/widgets/activity';
import { LoungeLayout, ReadingPromptGate } from '@/widgets/lounge';
import {
  ReadingLeagueLoading,
  ReadingLeagueSection,
} from '@/widgets/reading-league';

import { readActivityFeed } from '../../api/_helpers/readActivityFeed';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: '라운지 | page0127.' };

// 리그·안내 조회와 병렬로 시작한다. 실패한 경우에만 첫 페이지도 브라우저에서 재시도한다.
async function FirstActivities({ userId }: { userId: string }) {
  const firstPage = await readActivityFeed(userId, ACTIVITY_PAGE_SIZE, 0).catch(
    () => {
      console.warn('[feed] 첫 화면 조회 실패, 브라우저에서 다시 시도합니다.');
      return undefined;
    }
  );
  return <ActivityFeed userId={userId} firstPage={firstPage} />;
}

/** 기존 피드 주소를 유지해 알림과 저장된 링크가 계속 연결되게 한다. */
export default async function LoungePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?redirect=%2Ffeed');

  return (
    <PageContainer className='space-y-8'>
      {/* 리더 찾기는 메뉴 칸에서 빠지고 라운지 안으로 들어왔다(2026-11-26 HJ, 메뉴 네 칸 정리) */}
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <PageHeader
          title='라운지'
          description='서로의 책장이, 다음 한 권의 자극이 되도록.'
        />
        <Button asChild variant='outline' size='sm'>
          <IntentPrefetchLink href='/search'>
            <UserRoundSearch aria-hidden='true' className='mr-1.5 size-4' />
            리더 찾기
          </IntentPrefetchLink>
        </Button>
      </div>
      <LoungeLayout
        battle={
          <ErrorBoundary
            fallback={
              <p className='text-sm text-text-subtle'>
                리그를 표시하지 못했어요. 잠시 후 새로고침해 주세요.
              </p>
            }
          >
            <Suspense fallback={<ReadingLeagueLoading />}>
              <ReadingLeagueSection currentUserId={user.id} />
            </Suspense>
          </ErrorBoundary>
        }
        feed={
          <div aria-labelledby='lounge-activity-heading' className='space-y-4'>
            <h2
              id='lounge-activity-heading'
              className='text-lg font-semibold text-text-strong'
            >
              새로운 기록
            </h2>
            {/* 읽는 중인 책이 없을 때만 보인다. 조회를 기다리느라 피드가 늦지 않게 따로 감싼다. */}
            <Suspense fallback={null}>
              <ReadingPromptGate userId={user.id} />
            </Suspense>
            <Suspense
              fallback={
                <BookLoading
                  label='새로운 기록을 불러오는 중…'
                  className='py-12'
                  delayed
                />
              }
            >
              <FirstActivities userId={user.id} />
            </Suspense>
          </div>
        }
      />
    </PageContainer>
  );
}
