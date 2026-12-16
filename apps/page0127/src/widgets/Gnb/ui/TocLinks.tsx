'use client';

import { usePathname } from 'next/navigation';

import { Avatar, AvatarFallback, AvatarImage } from '@repo/ui';
import {
  Award,
  Bell,
  BookOpen,
  BookText,
  CalendarDays,
  CalendarHeart,
  Carrot,
  Grid3X3,
  Info,
  Keyboard,
  LibraryBig,
  ListChecks,
  LogIn,
  LogOut,
  Mail,
  Megaphone,
  Quote,
  Settings,
  Sparkles,
  UsersRound,
} from 'lucide-react';

import { cn } from '@/shared/lib/utils';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { nameInitials } from '@/entities/profile/model/displayName';

import { useLogout } from '@/features/auth/api/useLogout';

import { useUnseenNews } from '@/widgets/news-notice';

import {
  getTocGroups,
  isTocLinkActive,
  isTocLinkGroup,
} from '../model/tocLinks';

import type { TocEntry, TocIcon, TocLink } from '../model/tocLinks';
import type { TocMenuProps } from './TocMenu';
import type { LucideIcon } from 'lucide-react';
// PC 프로필 메뉴(ProfileDropdown)와 같은 그림을 쓴다 — 같은 곳은 같은 아이콘
const TOC_ICONS: Record<TocIcon, LucideIcon> = {
  library: BookOpen,
  quotes: Quote,
  recap: CalendarDays,
  badges: Award,
  taste: Sparkles,
  settings: Settings,
  notifications: Bell,
  lounge: UsersRound,
  allBooks: LibraryBig,
  stories: BookText,
  sentence: Carrot,
  bookCalendar: CalendarHeart,
  typing: Keyboard,
  tasteTest: ListChecks,
  readerBingo: Grid3X3,
  about: Info,
  updates: Megaphone,
  contact: Mail,
};

/**
 * 모바일에선 상단 바의 프로필 아바타(ProfileDropdown)를 숨기고, 그 역할을 목차 맨 위가 맡는다
 * (2026-11-24 HJ, C안). 320px 폰에서 상단 바가 40px 넘쳐 페이지가 좌우로 흔들렸기 때문이다.
 * 드롭다운에 있던 것(이름·설정·로그아웃)이 여기 있어야 잃는 기능이 없다. 내 서재는 하단 탭바 첫 칸이다.
 */
/**
 * 줄 크기
 * - main: 1뎁스(내 서재와 같은 높이 — 오늘의 문장·필사, 메뉴 네 칸)
 * - nested: 내 서재의 2뎁스(문장 서랍~설정) — 들여쓰고 작게, 흐리게(2026-11-30 HJ B안)
 * - sub: 잘 안 가는 곳(소개·공지·문의)
 */
type LinkSize = 'main' | 'nested' | 'sub';

const LINK_SIZE_CLASS: Record<LinkSize, string> = {
  main: 'h-12 text-base text-text-strong',
  nested: 'h-10 text-sm text-text-subtle hover:text-text-strong',
  sub: 'h-10 text-sm text-text-subtle hover:text-text-strong',
};

/**
 * 지금 페이지 점의 가로 자리 — 2뎁스(nested)는 묶음의 세로선 한가운데에 얹는다(2026-12-01 HJ).
 * 세로선(border-l 1px)과 링크 사이에 pl-1(4px)이 있어서, 선 중심은 링크 왼쪽 끝에서 -4.5px.
 * 점(6px)의 중심을 거기 두려면 -4.5 - 3 = -7.5px.
 */
const activeDotPosition = (size: LinkSize) =>
  size === 'nested' ? '-left-[7.5px]' : 'left-0';

const LinkIcon = ({
  link,
  size,
}: {
  link: { icon?: TocIcon };
  size: LinkSize;
}) => {
  if (!link.icon) return null;
  const Icon = TOC_ICONS[link.icon];
  return (
    <Icon
      aria-hidden='true'
      className={cn(
        'mr-3 shrink-0 text-text-subtle',
        size === 'main' ? 'size-5' : 'size-4'
      )}
    />
  );
};

export const TocLinks = ({
  user,
  loginHref,
  onClose,
}: Required<TocMenuProps> & { onClose: () => void }) => {
  const pathname = usePathname();
  const { logout } = useLogout();
  const isLoggedIn = !!user;
  const username = user?.username ?? null;
  const { updates: unseenUpdates, stories: unseenStories } = useUnseenNews();
  // 줄 오른쪽 작은 글자 — "새 소식 2"
  const newsCountFor = (href: string) => {
    if (href === '/updates' && unseenUpdates > 0)
      return `새 소식 ${unseenUpdates}`;
    if (href === '/blog' && unseenStories > 0) return `새 글 ${unseenStories}`;
    return null;
  };
  const renderNewsCount = (href: string) => {
    const text = newsCountFor(href);
    return text ? (
      <span className='ml-auto pl-3 text-xs font-semibold text-destructive'>
        {text}
      </span>
    ) : null;
  };

  const { account, main, daily, sub } = getTocGroups({
    isLoggedIn,
    username,
  });

  const profileRow = user ? (
    <>
      <Avatar className='size-9'>
        <AvatarImage src={user.photoUrl || undefined} alt='' />
        <AvatarFallback>{nameInitials(user.displayName)}</AvatarFallback>
      </Avatar>
      {/* 이름 줄이 곧 내 서재(1뎁스) — 아래 2뎁스보다 커야 위계가 보인다(2026-11-30 HJ B안) */}
      <span className='min-w-0 flex-1 truncate text-base font-semibold text-text-strong'>
        {user.displayName}
      </span>
      {username && (
        <span className='shrink-0 text-xs text-text-subtle'>내 서재 ›</span>
      )}
    </>
  ) : null;

  // 묶음(온라인 필사 > 작품들) — 이름 줄은 1뎁스 크기, 아래 작품은 내 서재 2뎁스와 같은 세로선·들여쓰기(2026-12-01 HJ)
  const renderEntry = (entry: TocEntry, size: LinkSize) => {
    if (!isTocLinkGroup(entry)) return renderLink(entry, size);
    return (
      <li key={`group:${entry.label}`}>
        <div className={cn('flex items-center px-3', LINK_SIZE_CLASS[size])}>
          <LinkIcon link={entry} size={size} />
          {entry.label}
        </div>
        <ul
          aria-label={entry.label}
          className='mb-1 ml-[1.375rem] border-l border-line pl-1'
        >
          {entry.children.map((child) => renderLink(child, 'nested'))}
        </ul>
      </li>
    );
  };

  const renderLink = (link: TocLink, size: LinkSize) => {
    const active = isTocLinkActive(pathname, link, username);
    return (
      // pcOnly: 폰에선 맨 위 이름 줄이 같은 곳(내 서재)으로 가서 뺀다
      <li
        key={link.href}
        className={link.pcOnly ? 'hidden md:block' : undefined}
      >
        {link.fullPageLoad ? (
          // 가로채기 라우트를 피해 페이지로 — 일반 a 는 전체 페이지를 새로 불러온다(tocLinks 의 fullPageLoad 참고)
          <a
            href={link.href}
            aria-current={active ? 'page' : undefined}
            onClick={onClose}
            className={cn(
              'relative flex items-center rounded-md px-3 transition-colors hover:bg-sunken',
              LINK_SIZE_CLASS[size],
              active && 'font-semibold text-text-strong'
            )}
          >
            {/* 지금 페이지 표시 — 민트는 면이 아니라 점으로만 쓴다(브랜드 규칙) */}
            {active && (
              <span
                aria-hidden='true'
                className={cn(
                  'absolute size-1.5 rounded-full bg-mint',
                  activeDotPosition(size)
                )}
              />
            )}
            <LinkIcon link={link} size={size} />
            {link.label}
            {renderNewsCount(link.href)}
          </a>
        ) : (
          <IntentPrefetchLink
            href={link.href}
            aria-current={active ? 'page' : undefined}
            // 지금 페이지를 다시 누르면 주소가 안 바뀌어 위의 자동 닫기가 안 돈다 → 직접 닫는다
            onClick={onClose}
            className={cn(
              'relative flex items-center rounded-md px-3 transition-colors hover:bg-sunken',
              LINK_SIZE_CLASS[size],
              active && 'font-semibold text-text-strong'
            )}
          >
            {/* 지금 페이지 표시 — 민트는 면이 아니라 점으로만 쓴다(브랜드 규칙) */}
            {active && (
              <span
                aria-hidden='true'
                className={cn(
                  'absolute size-1.5 rounded-full bg-mint',
                  activeDotPosition(size)
                )}
              />
            )}
            <LinkIcon link={link} size={size} />
            {link.label}
            {renderNewsCount(link.href)}
          </IntentPrefetchLink>
        )}
      </li>
    );
  };

  return (
    <nav
      aria-label='전체 메뉴'
      className='flex flex-1 flex-col gap-4 overflow-y-auto px-3 pb-6'
    >
      {user ? (
        // PC 에선 머리글 프로필 동그라미가 같은 목록을 보여 준다 → 폰에서만(단독 페이지도 같음)
        <div className='md:hidden'>
          {/* 누구로 로그인했는지 — 누르면 내 서재(PC 드롭다운의 이름 줄·내 서재와 같은 역할) */}
          {username ? (
            <IntentPrefetchLink
              href={`/${username}`}
              onClick={onClose}
              className='mb-2 flex items-center gap-3 rounded-md px-3 py-1 transition-colors hover:bg-sunken'
            >
              {profileRow}
            </IntentPrefetchLink>
          ) : (
            <div className='mb-2 flex items-center gap-3 px-3 py-1'>
              {profileRow}
            </div>
          )}
          {/* 내 서재의 2뎁스 — 아바타 가운데 줄에 맞춘 세로선으로 "이름 줄에 딸린 것"임을 보인다 */}
          <ul className='ml-[1.875rem] border-l border-line pl-1'>
            {account.map((link) => renderLink(link, 'nested'))}
          </ul>
        </div>
      ) : (
        // 비로그인도 같은 자리에 "나" 칸 — 로그인으로 가는 길(2026-11-29 HJ).
        // PC 는 머리글에 로그인 버튼이 이미 있어서 폰에서만.
        <div className='flex items-center gap-3 border-b border-line px-3 pb-4 md:hidden'>
          <span className='flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-sunken'>
            <LogIn aria-hidden='true' className='size-4 text-text-subtle' />
          </span>
          <span className='min-w-0 flex-1 truncate text-sm text-text-strong'>
            내 서재 만들기
          </span>
          <IntentPrefetchLink
            href={loginHref}
            onClick={onClose}
            className='shrink-0 rounded-lg bg-primary px-3 py-1.5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90'
          >
            로그인
          </IntentPrefetchLink>
        </div>
      )}
      {/*
              메뉴 네 칸 — PC·폰, 로그인·비로그인, 어느 페이지든 같은 자리(맨 위, 폰은 "나" 칸 바로 아래).
              2026-12-01 HJ: ☰ 내용이 페이지마다 바뀌어 헷갈렸다 → 하단 탭·머리글과 겹쳐도 늘 넣는다.
              폰 로그인은 맨 위 이름 줄이 내 서재라 내 서재 줄은 PC 에서만(pcOnly).
            */}
      {main.length > 0 && (
        <ul
          className={cn(
            'border-b border-line pb-4',
            user && 'border-t pt-4 md:border-t-0 md:pt-0'
          )}
        >
          {main.map((link) => renderLink(link, 'main'))}
        </ul>
      )}
      {/*
              오늘의 문장·필사 — 메뉴 네 칸과 같은 1뎁스(2026-11-30 HJ B안).
              "하루 한 번" 이름표는 뺐다: 이름표가 있으면 두 줄이 다른 층으로 읽힌다.
            */}
      <ul aria-label='하루 한 번'>
        {daily.map((entry) => renderEntry(entry, 'main'))}
      </ul>
      <ul className='border-t border-line pt-4'>
        {sub.map((link) => renderLink(link, 'sub'))}
      </ul>
      {user && (
        <button
          type='button'
          onClick={() => {
            onClose();
            logout();
          }}
          className='mt-auto flex h-10 items-center gap-2 rounded-md px-3 text-sm text-destructive transition-colors hover:bg-sunken md:hidden'
        >
          <LogOut aria-hidden='true' className='size-4' />
          로그아웃
        </button>
      )}
    </nav>
  );
};
