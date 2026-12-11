'use client';

import { useTransition } from 'react';

import { useRouter } from 'next/navigation';

import { Button, PageContainer } from '@repo/ui';

export const PublicLibraryLoadError = ({
  message,
  retryHref,
}: {
  message: string;
  retryHref?: string;
}) => {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();

  return (
    <PageContainer>
      <div className='flex min-h-64 flex-col items-center justify-center gap-4 py-12 text-center'>
        <p role='alert' className='text-text-body'>
          {message}
        </p>
        {retryHref ? (
          <Button asChild>
            <a href={retryHref}>다시 불러오기</a>
          </Button>
        ) : (
          <Button
            type='button'
            loading={isRefreshing}
            onClick={() => startTransition(() => router.refresh())}
          >
            다시 불러오기
          </Button>
        )}
      </div>
    </PageContainer>
  );
};
