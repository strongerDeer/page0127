import { Skeleton } from '@repo/ui';

import styles from './BookListItem.module.css';

/** 실제 도서 카드의 표지 슬롯 높이와 제목 위치를 유지한다. */
export const BookListItemSkeleton = () => {
  return (
    <div className='flex flex-col items-center gap-4'>
      <Skeleton className={`${styles.coverPlaceholder} w-2/3 max-w-32`} />
      <div className='flex w-full flex-col items-center gap-2'>
        <Skeleton className='h-4 w-3/4' />
        <Skeleton className='h-3 w-1/2' />
      </div>
    </div>
  );
};
