import {
  SegmentedControl,
  SegmentedControlItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/ui';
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

    <Select value={sortOption} onValueChange={onSortChange}>
      <SelectTrigger
        aria-label='정렬 기준'
        className='w-[120px] max-[360px]:w-[112px]'
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent align='end'>
        <SelectItem value='created_at-desc'>
          {wishlist ? '최근 담은 순' : '최신순'}
        </SelectItem>
        <SelectItem value='created_at-asc'>
          {wishlist ? '먼저 담은 순' : '오래된순'}
        </SelectItem>
        {!wishlist && (
          <>
            <SelectItem value='rating-desc'>별점 높은순</SelectItem>
            <SelectItem value='rating-asc'>별점 낮은순</SelectItem>
          </>
        )}
        <SelectItem value='title-asc'>제목순 (ㄱ-ㅎ)</SelectItem>
        <SelectItem value='title-desc'>제목순 (ㅎ-ㄱ)</SelectItem>
        {!wishlist && (
          <>
            <SelectItem value='series-asc'>시리즈순</SelectItem>
            <SelectItem value='publisher-asc'>출판사순</SelectItem>
            <SelectItem value='author-asc'>작가순</SelectItem>
          </>
        )}
        {/* 같은 분야끼리 붙여 꽂고 경계에 칸막이 — 책장에서만 칸막이가 보인다 */}
        <SelectItem value={CATEGORY_SORT}>분야순</SelectItem>
      </SelectContent>
    </Select>
  </>
);
