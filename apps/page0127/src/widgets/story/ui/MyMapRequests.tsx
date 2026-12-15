'use client';

import Link from 'next/link';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';

import { apiClient } from '@/shared/api/client';
import { API_ENDPOINTS } from '@/shared/config/endpoints';

import {
  mapRequestKey,
  type MyMapRequest,
} from '@/entities/story/model/mapRequest';
import {
  formatStoryShortDate,
  storyMapPath,
} from '@/entities/story/model/paths';

export const MyMapRequests = ({ userId }: { userId: string }) => {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: mapRequestKey(userId),
    queryFn: async () =>
      (await apiClient.get<MyMapRequest[]>(API_ENDPOINTS.stories.mapRequests))
        .data,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  if (isPending)
    return (
      <p role='status' className='py-4 text-sm text-text-subtle'>
        신청 목록을 불러오고 있어요…
      </p>
    );
  if (isError)
    return (
      <div className='flex flex-wrap items-center gap-2 py-3 text-sm'>
        <p role='alert'>신청 목록을 불러오지 못했어요.</p>
        <button
          type='button'
          onClick={() => void refetch()}
          className='font-medium text-primary'
        >
          다시 시도
        </button>
      </div>
    );
  if (!data.length)
    return (
      <p className='py-4 text-sm text-text-subtle'>
        아직 신청한 책이 없어요. 아래에서 책을 검색해 신청해 보세요.
      </p>
    );
  return (
    <ul className='max-h-96 divide-y divide-line-soft overflow-y-auto border-t border-line-soft'>
      {data.map(
        ({ isbn, title, publisher, author, created_at, status, slug }) => (
          <li
            key={isbn}
            className='flex items-center justify-between gap-2 py-3'
          >
            <div className='min-w-0'>
              <p className='text-sm font-semibold wrap-anywhere break-keep text-text-strong'>
                {title}
              </p>
              <p className='mt-1 text-xs wrap-anywhere text-text-subtle'>
                {[author, publisher].filter(Boolean).join(' · ')}
              </p>
              <p className='mt-1 text-xs text-text-subtle'>
                {formatStoryShortDate(created_at)} 신청
              </p>
            </div>
            {status === 'ready' && slug ? (
              <Link
                href={storyMapPath(slug)}
                aria-label={`${title} 인물관계도 보기`}
                className='inline-flex min-h-10 shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline'
              >
                완성 · 보기 <ArrowRight aria-hidden className='size-3.5' />
              </Link>
            ) : status === 'making' ? (
              <span className='shrink-0 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary'>
                제작 중
              </span>
            ) : (
              <span className='shrink-0 rounded-full bg-sunken px-3 py-1.5 text-xs font-medium text-text-subtle'>
                신청 완료
              </span>
            )}
          </li>
        )
      )}
    </ul>
  );
};
