import type { ReactNode } from 'react';

type FilterChipProps = {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
};

/**
 * 어드민 목록 거르기 칩 — 고른 것만 남색 바탕 (책 달력·오늘의 문장 어드민이 같이 쓴다).
 * 켜짐/꺼짐은 aria-pressed 로 스크린리더에도 알린다.
 */
export const FilterChip = ({ active, onClick, children }: FilterChipProps) => (
  <button
    type='button'
    onClick={onClick}
    aria-pressed={active}
    className={
      active
        ? 'rounded-full border border-text-strong bg-text-strong px-3 py-1 text-xs text-white'
        : 'rounded-full border border-line bg-white px-3 py-1 text-xs text-text-strong hover:bg-accent'
    }
  >
    {children}
  </button>
);
