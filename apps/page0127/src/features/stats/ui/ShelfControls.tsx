import { SegmentedControl, SegmentedControlItem } from '@repo/ui';
import { LayoutGrid, Library } from 'lucide-react';

import { useLocalStorage } from '@/shared/lib/hooks/useLocalStorage';

import { CATEGORY_SORT } from '../model/orderByCategory';

type ViewMode = 'shelf' | 'feed';

export const useShelfViewMode = () =>
  useLocalStorage<ViewMode>('library-view-mode', 'shelf');

type ShelfControlsProps = {
  viewMode: ViewMode;
  onViewChange: (mode: ViewMode) => void;
  sortOption: string;
  onSortChange: (option: string) => void;
  wishlist?: boolean;
};

export const ShelfControls = ({
  viewMode,
  onViewChange,
  sortOption,
  onSortChange,
  wishlist = false,
}: ShelfControlsProps) => (
  <>
    {/* 분절 버튼 — 고른 쪽은 파란 면(default). 연회색(secondary)은 무엇이 선택됐는지 안 보였다 */}
    <SegmentedControl
      aria-label='책장 보기'
      className='max-[360px]:[&>button]:gap-1 max-[360px]:[&>button]:px-2'
    >
      <SegmentedControlItem
        aria-pressed={viewMode === 'shelf'}
        onClick={() => onViewChange('shelf')}
      >
        <Library className='h-4 w-4' />
        {/* 아이콘만으로는 무엇이 바뀌는지 알기 어려웠다 */}
        <span className='ml-1'>책등</span>
      </SegmentedControlItem>
      <SegmentedControlItem
        aria-pressed={viewMode === 'feed'}
        onClick={() => onViewChange('feed')}
      >
        <LayoutGrid className='h-4 w-4' />
        <span className='ml-1'>표지</span>
      </SegmentedControlItem>
    </SegmentedControl>

    <select
      value={sortOption}
      onChange={(event) => onSortChange(event.target.value)}
      aria-label='정렬 기준'
      className='h-9 w-[120px] cursor-pointer rounded-md border-0 bg-transparent px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring max-[360px]:w-[112px] max-[360px]:px-1 [&_option]:bg-card [&_option]:text-text-strong'
    >
      <option value='created_at-desc'>
        {wishlist ? '최근 담은 순' : '최신순'}
      </option>
      <option value='created_at-asc'>
        {wishlist ? '먼저 담은 순' : '오래된순'}
      </option>
      {!wishlist && (
        <>
          <option value='rating-desc'>별점 높은순</option>
          <option value='rating-asc'>별점 낮은순</option>
        </>
      )}
      <option value='title-asc'>제목순 (ㄱ-ㅎ)</option>
      <option value='title-desc'>제목순 (ㅎ-ㄱ)</option>
      {!wishlist && (
        <>
          <option value='series-asc'>시리즈순</option>
          <option value='publisher-asc'>출판사순</option>
          <option value='author-asc'>작가순</option>
        </>
      )}
      {/* 같은 분야끼리 붙여 꽂고 경계에 칸막이 — 책장에서만 칸막이가 보인다 */}
      <option value={CATEGORY_SORT}>분야순</option>
    </select>
  </>
);
