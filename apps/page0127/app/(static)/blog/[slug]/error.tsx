'use client';

import { useEffect } from 'react';

import Link from 'next/link';

import { Button, PageContainer } from '@repo/ui';

import { captureClientException } from '@/shared/lib/sentry/clientSentry';

export default function StoryError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    // 서버 렌더 오류는 이미 서버에서 수집한다.
    if (!error.digest) captureClientException(error);
  }, [error]);

  return (
    <PageContainer>
      <div className='flex min-h-64 flex-col items-center justify-center gap-4 py-12 text-center'>
        <h1 role='alert' className='heading-2'>
          책 이야기를 불러오지 못했어요.
        </h1>
        <p className='text-text-body'>잠시 후 다시 시도해 주세요.</p>
        <Button onClick={() => window.location.reload()}>다시 불러오기</Button>
        <Link href='/blog' className='text-sm text-text-subtle underline'>
          다른 책 이야기 보기
        </Link>
      </div>
    </PageContainer>
  );
}
