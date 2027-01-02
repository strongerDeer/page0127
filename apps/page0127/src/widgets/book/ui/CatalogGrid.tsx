'use client';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import type { ReactNode } from 'react';

// 표지·제목 링크만 센다. 담기, 책 이야기 등 카드 안의 다른 동작은 제외한다.
export const CatalogGrid = ({
  searching,
  children,
}: {
  searching: boolean;
  children: ReactNode;
}) => {
  return (
    <div
      className='grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6'
      onClickCapture={
        searching
          ? (event) => {
              if (
                event.target instanceof Element &&
                event.target.closest(
                  'a[href^="/books/info/"],a[href^="/books/mine/"]'
                )
              ) {
                trackEvent('catalog_search_select', { location: 'catalog' });
              }
            }
          : undefined
      }
    >
      {children}
    </div>
  );
}
