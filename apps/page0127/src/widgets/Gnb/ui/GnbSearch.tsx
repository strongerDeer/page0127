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
      className='relative flex min-w-0 w-full items-center gap-2 sm:gap-1'
    >
      <input
        type='search'
        name='q'
        enterKeyHint='search'
        placeholder='제목·저자·출판사'
        aria-label='제목·저자·출판사로 검색'
        className={`min-w-0 w-full rounded-full border border-line bg-sunken pl-4 text-text-strong placeholder:text-text-subtle focus:border-primary/60 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/10 ${showSubmit ? 'h-9 pr-4 text-[16px] placeholder:text-sm' : 'h-8 pr-11 text-[13px] lg:h-9 lg:text-sm pointer-coarse:focus:text-[16px]'}`}
      />
      <button
        type='submit'
        aria-label='검색'
        className={`grid size-[44px] shrink-0 place-items-center rounded-full transition-colors ${showSubmit ? 'border-4 border-transparent bg-primary bg-clip-padding text-primary-foreground hover:bg-primary/90 active:bg-primary/80' : 'absolute right-0 top-1/2 -translate-y-1/2 text-text-subtle hover:text-primary active:text-primary'}`}
      >
        <Search
          aria-hidden='true'
          strokeWidth={1.8}
          className={showSubmit ? 'size-[18px]' : 'size-4'}
        />
      </button>
    </Form>
  );
};
