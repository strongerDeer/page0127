'use client';

import dynamic from 'next/dynamic';

// 서버에서 소유자·도서 종류에 따라 선택한 UI만 내려받는다.
// 서버 컴포넌트에서 직접 dynamic을 쓰면 클라이언트 번들이 분리되지 않는다.
export const BookQuotesSection = dynamic(() =>
  import('@/features/book-quote/ui/BookQuotesSection').then(
    (m) => m.BookQuotesSection
  )
);

export const ReadTooButton = dynamic(() =>
  import('@/features/shelf-preview/ui/ReadTooButton').then(
    (m) => m.ReadTooButton
  )
);
