'use client';

import { lazy, Suspense } from 'react';

import { RenderWhenNear } from '@/shared/ui/RenderWhenNear';

import type { ComponentProps } from 'react';

const GlobalBookCommentSection = lazy(() =>
  import('./GlobalBookCommentSection').then((m) => ({
    default: m.GlobalBookCommentSection,
  }))
);
const BookStreamSection = lazy(() =>
  import('./BookStreamSection').then((m) => ({ default: m.BookStreamSection }))
);

// 검색에서 읽을 댓글이 있으면 서버 HTML에 그대로 싣는다.
// 목록이 비었거나 조회에 실패한 경우에만 입력창과 재조회 코드를 늦춘다.
export const BookInfoComments = (
  props: ComponentProps<typeof GlobalBookCommentSection>
) => {
  const title = (
    <h2 className='heading-2 border-t border-line pt-6'>이 책에 남긴 말</h2>
  );
  const thread = (
    <Suspense fallback={title}>
      <GlobalBookCommentSection {...props} />
    </Suspense>
  );
  if (props.initialComments?.length) return thread;

  return (
    <RenderWhenNear className='min-h-36' placeholder={title}>
      {thread}
    </RenderWhenNear>
  );
};

// 해시 링크가 처음부터 동작하도록 앵커와 제목은 항상 남긴다.
const streamPlaceholder = (
  <div aria-hidden className='h-24 animate-pulse rounded-lg bg-muted' />
);
export const BookConversation = (
  props: ComponentProps<typeof BookStreamSection>
) => (
  <section id='book-conversation' className='mt-6 scroll-mt-24'>
    <h2 className='heading-2 mb-3'>댓글과 활동</h2>
    <RenderWhenNear
      rootMargin='120px 0px'
      className='min-h-44'
      placeholder={streamPlaceholder}
    >
      <Suspense fallback={streamPlaceholder}>
        <BookStreamSection {...props} />
      </Suspense>
    </RenderWhenNear>
  </section>
);
