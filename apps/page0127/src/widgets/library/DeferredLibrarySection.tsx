'use client';

import { type ReactNode,Suspense, use } from 'react';

import { ErrorBoundary } from '@repo/ui';

const LibrarySectionValue = <T,>({
  data,
  children,
}: {
  data: Promise<T>;
  children: (value: T) => ReactNode;
}) => children(use(data));

/** 부가 조회가 늦거나 실패해도 다른 서재 영역은 유지한다. */
export const DeferredLibrarySection = <T,>({
  data,
  pending = null,
  failed = null,
  children,
}: {
  data: Promise<T>;
  pending?: ReactNode;
  failed?: ReactNode;
  children: (value: T) => ReactNode;
}) => (
  <ErrorBoundary fallback={failed}>
    <Suspense fallback={pending}>
      <LibrarySectionValue data={data}>{children}</LibrarySectionValue>
    </Suspense>
  </ErrorBoundary>
);
