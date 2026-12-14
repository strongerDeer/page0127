'use client';

import Link from 'next/link';

import { StatePanel } from '@repo/ui';

import { type Activity, activityApi, activityKeys } from '@/entities/activity';

import { ActivityList } from './ActivityList';

/**
 * 팔로잉 피드 — ActivityList에 피드 데이터 소스를 주입한다.
 */
export const ActivityFeed = ({
  userId,
  firstPage,
}: {
  userId: string;
  firstPage?: Activity[];
}) => (
  <ActivityList
    queryKey={[...activityKeys.feeds(), userId]}
    firstPage={firstPage}
    queryFn={(params) => activityApi.getFeed(params)}
    emptyState={
      <StatePanel message='팔로우한 사람이 책을 읽으면 여기에 쌓여요.'>
        <Link
          href='/search'
          className='text-sm font-medium text-primary hover:underline'
        >
          함께 읽는 사람 찾아보기
        </Link>
      </StatePanel>
    }
  />
);
