'use client';

import {
  SegmentedControl,
  SegmentedControlItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/ui';

import { coachTarget } from '@/features/onboarding/model/coachTips';

import type { ReactNode } from 'react';

/**
 * 전체 ↔ 연도별 뷰 전환 세그먼티드 탭
 *
 * 디자인 의도:
 * - '전체'(누적)를 연도들과 구분선으로 나눠 "누적 vs 특정 해" 위계를 탭 바에 새긴다.
 * - 활성 탭은 primary 배경으로 강조 → 지금 어느 뷰를 보는지 한눈에.
 * - 셀렉트박스 + 차트 내 '월별/연도별' 탭 두 개를 이 하나로 대체한다.
 * - 연도는 모바일에서 늘 셀렉트로 접는다. 390px 에서 탭이 넷을 넘으면 한 해만
 *   아랫줄로 떨어졌다(2026-10-24 운영 점검). 데스크탑도 연도가
 *   MAX_YEAR_TABS 를 넘으면 셀렉트로 접는다 — 기록이 쌓일수록 탭 바가 길어지므로.
 */
const MAX_YEAR_TABS = 5;

type ViewTabsProps = {
  /** 기록이 있는 연도 목록 (내림차순) */
  years: number[];
  /** 현재 선택된 연도 (연도 뷰일 때만 의미) */
  selectedYear: number;
  /** 전체(누적) 뷰인지 */
  isAllView: boolean;
  /** 탭 클릭 값은 URL을 관리하는 상위에서 정한다. */
  onChange: (value: string) => void;
  /** 내 서재에서만 전달한다. 0권이어도 탭을 보여 준다. */
  wishlistCount?: number;
  /** 지금 위시리스트 뷰를 보고 있는지 — true면 연도·전체 탭은 비활성 */
  isWishlistView?: boolean;
  /** 이 연도 탭에 목표 설정 코치 팁을 붙인다 (내 서재에서만 넘긴다) */
  goalYear?: number;
  additionalView?: {
    label: string;
    count?: number;
    countSlot?: ReactNode;
    active: boolean;
    onSelect: () => void;
  };
};

export const ViewTabs = ({
  years,
  selectedYear,
  isAllView,
  onChange,
  wishlistCount,
  isWishlistView = false,
  goalYear,
  additionalView,
}: ViewTabsProps) => {
  const periodActive = !isWishlistView && !additionalView?.active;
  const yearActive = periodActive && !isAllView;
  const collapseAlways = years.length > MAX_YEAR_TABS;

  return (
    <SegmentedControl
      aria-label={additionalView ? '서재 보기' : '통계 기간'}
      className={`max-[375px]:gap-0 max-[375px]:[&>button]:gap-1 max-[375px]:[&>button]:px-2 ${
        additionalView ? 'max-[375px]:[&>span]:mx-0.5' : ''
      }`}
    >
      {/* 전체(누적) — 연도들과 구분선으로 분리 */}
      <SegmentedControlItem
        type='button'
        aria-pressed={isAllView && periodActive}
        onClick={() => onChange('all')}
      >
        전체
      </SegmentedControlItem>

      <span className='mx-1 h-4 w-px bg-line-soft' aria-hidden />

      {/* 연도 — 모바일(또는 연도가 많을 때)은 셀렉트, 그 밖엔 탭.
          둘 다 그려 두고 CSS 로 하나만 보인다. 코치 팁은 보이는 쪽을 찾아 붙는다. */}
      {years.length > 0 && (
        <Select
          value={yearActive ? selectedYear.toString() : ''}
          onValueChange={onChange}
        >
          <SelectTrigger
            aria-label='연도 선택'
            data-active={yearActive}
            className={`shrink-0 gap-1 bg-card px-2 data-[active=true]:border-primary data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[active=true]:[&>svg]:text-current! data-[active=true]:[&>svg]:opacity-100 ${collapseAlways ? '' : 'sm:hidden'}`}
            {...(goalYear !== undefined && years.includes(goalYear)
              ? coachTarget('set-goal')
              : {})}
          >
            <SelectValue placeholder='연도별'>
              {yearActive ? `${selectedYear}년` : undefined}
            </SelectValue>
          </SelectTrigger>
          <SelectContent align='start'>
            {years.map((year) => (
              <SelectItem key={year} value={year.toString()}>
                {year}년
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {!collapseAlways &&
        years.map((year) => {
          const active = yearActive && year === selectedYear;
          return (
            <SegmentedControlItem
              key={year}
              type='button'
              aria-pressed={active}
              onClick={() => onChange(year.toString())}
              className='hidden sm:inline-flex'
              {...(year === goalYear ? coachTarget('set-goal') : {})}
            >
              {year}
            </SegmentedControlItem>
          );
        })}

      {/* 읽고 싶어요(위시리스트) — 서재(완독·읽는 중)와 성격이 달라 구분선 뒤로 뺀다 */}
      {wishlistCount !== undefined && (
        <>
          <span className='mx-1 h-4 w-px bg-line-soft' aria-hidden />
          <SegmentedControlItem
            type='button'
            aria-pressed={isWishlistView}
            onClick={() => onChange('wishlist')}
          >
            읽고 싶어요
            <span className='text-xs tabular-nums'>
              {wishlistCount.toLocaleString('ko-KR')}권
            </span>
          </SegmentedControlItem>
        </>
      )}
      {additionalView && (
        <>
          <span className='mx-1 h-4 w-px bg-line-soft' aria-hidden />
          <SegmentedControlItem
            type='button'
            aria-pressed={additionalView.active}
            onClick={additionalView.onSelect}
          >
            {additionalView.label}
            {additionalView.countSlot}
            {additionalView.count !== undefined && (
              <span className='text-xs tabular-nums'>
                {additionalView.count.toLocaleString('ko-KR')}권
              </span>
            )}
          </SegmentedControlItem>
        </>
      )}
    </SegmentedControl>
  );
};
