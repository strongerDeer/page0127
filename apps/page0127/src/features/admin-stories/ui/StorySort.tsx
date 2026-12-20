'use client';

import { useRouter } from 'next/navigation';

import { ChevronDown } from 'lucide-react';

export const STORY_SORT_OPTIONS = [
  ['updated', '최근 수정순'],
  ['site', '사이트 조회순'],
  ['views', 'GA4 국내 조회순'],
  ['impressions', '검색 노출순'],
] as const;

export type StorySortValue = (typeof STORY_SORT_OPTIONS)[number][0];

export const StorySort = ({ value }: { value: StorySortValue }) => {
  const router = useRouter();

  return (
    <label className='inline-flex items-center gap-2 text-sm font-medium text-text-subtle'>
      정렬
      <span className='relative'>
        <select
          value={value}
          className='min-h-10 cursor-pointer appearance-none rounded-lg border border-line bg-background ps-3 pe-10 text-sm font-medium text-text-strong hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
          onChange={(event) => {
            const query = new URLSearchParams(window.location.search);
            if (event.target.value === 'updated') query.delete('sort');
            else query.set('sort', event.target.value);
            router.replace(
              query.size ? `/admin/stories?${query}` : '/admin/stories',
              { scroll: false }
            );
          }}
        >
          {STORY_SORT_OPTIONS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden
          className='pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-text-subtle'
        />
      </span>
    </label>
  );
};
