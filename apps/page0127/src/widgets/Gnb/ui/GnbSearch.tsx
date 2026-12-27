import Form from 'next/form';

import { Search } from 'lucide-react';

/**
 * GNB 검색창
 *
 * 학습 포인트:
 * - GET 폼을 유지하면서 앱 안에서는 검색 결과로 클라이언트 이동한다.
 */
export const GnbSearch = ({
  showSubmit = false,
  onSubmit,
}: {
  showSubmit?: boolean;
  onSubmit?: () => void;
}) => {
  return (
    <Form
      action='/books/all'
      prefetch={false}
      onSubmit={onSubmit}
      role='search'
      className='relative flex min-w-0 w-full gap-2'
    >
      <Search
        aria-hidden='true'
        className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-subtle'
      />
      <input
        type='search'
        name='q'
        placeholder={
          showSubmit ? '제목·저자·출판사' : '제목·저자·출판사로 검색'
        }
        aria-label='제목·저자·출판사로 검색'
        className='h-9 max-lg:h-[44px] max-lg:text-[16px] min-w-0 w-full rounded-md max-lg:rounded-lg border border-line bg-sunken pl-9 pr-4 text-sm text-text-strong placeholder:text-text-subtle focus:border-primary/60 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/10'
      />
      {showSubmit && (
        <button
          type='submit'
          className='h-[44px] shrink-0 rounded-md max-lg:rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 active:bg-primary/80'
        >
          검색
        </button>
      )}
    </Form>
  );
};
