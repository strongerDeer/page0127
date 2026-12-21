'use client';

import { Button } from '@repo/ui';

export const RoomBooksError = () => (
  <main className='grid min-h-svh place-items-center bg-background p-6 text-center'>
    <div>
      <h1 className='text-lg font-semibold text-text-strong'>
        책 목록을 불러오지 못했어요
      </h1>
      <p className='mt-2 text-sm text-text-body'>
        잠시 후 다시 시도해 주세요.
      </p>
      <Button className='mt-5 min-h-11' onClick={() => window.location.reload()}>
        다시 시도
      </Button>
    </div>
  </main>
);
