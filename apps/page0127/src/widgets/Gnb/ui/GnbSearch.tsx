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
      <input
        type='search'
        name='q'
        enterKeyHint='search'
        placeholder='제목·저자·출판사'
        aria-label='제목·저자·출판사로 검색'
        className={`h-9 max-lg:h-[44px] max-lg:text-[16px] min-w-0 w-full rounded-full border border-line bg-sunken pl-4 text-sm text-text-strong placeholder:text-text-subtle focus:border-primary/60 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/10 ${showSubmit ? 'pr-4' : 'pr-11'}`}
      />
      <button
        type='submit'
        aria-label='검색'
        className={`grid size-[44px] shrink-0 place-items-center rounded-full transition-colors ${showSubmit ? 'bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80' : 'absolute right-0 top-1/2 -translate-y-1/2 text-text-subtle hover:text-primary active:text-primary'}`}
      >
        <Search aria-hidden='true' strokeWidth={1.8} className='size-[20px]' />
      </button>
    </Form>
  );
};
