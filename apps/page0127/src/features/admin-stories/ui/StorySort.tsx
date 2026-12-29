'use client';

import { useRouter } from 'next/navigation';

import { AdminSelect } from '@/shared/ui/AdminSelect';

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
      <AdminSelect
        label='정렬'
        value={value}
        onValueChange={(key) => {
          const query = new URLSearchParams(window.location.search);
          if (key === 'updated') query.delete('sort');
          else query.set('sort', key);
          router.replace(
            query.size ? `/admin/stories?${query}` : '/admin/stories',
            { scroll: false }
          );
        }}
        options={STORY_SORT_OPTIONS.map(([value, label]) => ({ value, label }))}
      />
    </label>
  );
};
