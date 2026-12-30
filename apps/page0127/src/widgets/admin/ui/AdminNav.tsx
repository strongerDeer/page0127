import {
  BookCheck,
  BookMarked,
  BookOpenText,
  Bug,
  CalendarDays,
  Flag,
  Gauge,
  Grid3X3,
  ImageIcon,
  LayoutDashboard,
  Library,
  LineChart,
  Quote,
  Receipt,
  Users,
} from 'lucide-react';

import { momentsTitle } from '@/entities/reader-bingo/moments';

import { AdminNavLink } from './AdminNavLink';

import type { AdminNavBadges, AdminNavGroup } from '../model/adminNav';

/**
 * 대시보드가 운영 콘솔의 첫 화면이고, 유입분석은 바로 다음에 둔다.
 * 품질·에러·AI 비용은 맨 아래 "점검"에 둔다. 회귀·예산 초과·대기 신고는
 * 대시보드 "오늘 볼 것"(admin-overview/lib/attention.ts)이 먼저 띄워 주니 메뉴 위치로 챙길 필요가 없다.
 *
 * 이모지 대신 lucide 단색 아이콘, 입체는 1px 선으로만 표현한다.
 */
const NAV_GROUPS: AdminNavGroup[] = [
  {
    label: '자주 보는 곳',
    items: [
      { href: '/admin', label: '대시보드', icon: LayoutDashboard },
      { href: '/admin/analytics', label: '유입분석', icon: LineChart },
    ],
  },
  {
    label: '콘텐츠',
    items: [
      { href: '/admin/stories', label: '책 이야기', icon: BookOpenText },
      { href: '/admin/bingo', label: momentsTitle, icon: Grid3X3 },
      { href: '/admin/sentences', label: '오늘의 문장', icon: Quote },
      { href: '/admin/banners', label: '메인 배너', icon: ImageIcon },
      // 책 기념일·도서전·전시(2026-12-05 HJ) — 오늘의 문장 위 한 줄과 책 달력 페이지가 읽는다
      { href: '/admin/book-calendar', label: '책 달력', icon: CalendarDays },
      // 어드민만 열린 미리 보기(2026-11-29) — 화면은 서재 쪽 주소에 있다
      {
        href: '/dashboard/autobiography',
        label: '독서 자서전',
        icon: BookMarked,
        openInNewTab: true,
      },
    ],
  },
  {
    label: '운영',
    items: [
      {
        href: '/admin/members',
        label: '회원 관리',
        icon: Users,
        badge: 'members',
      },
      {
        href: '/admin/books',
        label: '도서 검수',
        icon: BookCheck,
        badge: 'books',
      },
      // 승인된 공용 책 — 서점에서 넣기·에디터 노트(2026-12-04 HJ)
      { href: '/admin/catalog', label: '전체 도서', icon: Library },
      { href: '/admin/reports', label: '신고', icon: Flag, badge: 'reports' },
    ],
  },
  {
    label: '점검',
    items: [
      { href: '/admin/quality', label: '품질', icon: Gauge },
      { href: '/admin/errors', label: '에러', icon: Bug },
      { href: '/admin/costs', label: 'AI 비용', icon: Receipt },
    ],
  },
];

// 서버 컴포넌트로 둔다. 현재 주소를 알아야 하는 링크 한 조각(AdminNavLink)만 클라이언트다.
type AdminNavProps = {
  /** 메뉴 옆 숫자. 레이아웃이 서버에서 읽어 넘긴다 */
  badges?: AdminNavBadges;
};

export const AdminNav = ({ badges = {} }: AdminNavProps) => {
  return (
    // 모바일은 가로로 스크롤되는 한 줄(묶음 사이는 세로 선), md 이상은 묶음 제목이 붙은 세로 목록
    // relative: 안의 sr-only 묶음 제목(절대 위치)을 이 줄 안에 가둔다. 없으면 메뉴 줄 오른쪽 끝 위치의
    // 1px 조각이 문서를 넓혀 폰에서 어드민 모든 화면에 가로 스크롤이 생긴다(2026-12-05)
    <nav
      aria-label='운영 콘솔 메뉴'
      className='relative flex gap-1 overflow-x-auto p-2 md:flex-col md:gap-4 md:overflow-visible md:p-4'
    >
      {NAV_GROUPS.map((group, i) => (
        <div
          key={group.label}
          role='group'
          aria-labelledby={`admin-nav-${i}`}
          className='flex shrink-0 gap-1 border-line md:flex-col [&:not(:first-child)]:border-l [&:not(:first-child)]:pl-1 md:[&:not(:first-child)]:border-l-0 md:[&:not(:first-child)]:pl-0'
        >
          {/* 가로 한 줄에서는 제목이 자리만 차지해서 숨긴다(스크린 리더에는 남김) */}
          <span
            id={`admin-nav-${i}`}
            className='sr-only md:not-sr-only md:px-3 md:pb-1 md:text-xs md:text-text-subtle'
          >
            {group.label}
          </span>
          {group.items.map((item) => (
            <AdminNavLink
              key={item.href}
              href={item.href}
              label={item.label}
              // 아이콘은 여기(서버)서 그려서 JSX 로 넘긴다 — 컴포넌트 함수는 클라이언트로 못 넘긴다
              icon={
                <item.icon
                  className='size-4 text-neutral-500 dark:text-neutral-400'
                  aria-hidden
                />
              }
              count={item.badge ? badges[item.badge] : undefined}
              openInNewTab={item.openInNewTab}
            />
          ))}
        </div>
      ))}
    </nav>
  );
};
