'use client';

import { useState } from 'react';

import { usePathname } from 'next/navigation';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@repo/ui';
import {
  Award,
  BookOpen,
  BookText,
  CalendarDays,
  Carrot,
  Info,
  Keyboard,
  LibraryBig,
  LogIn,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  Quote,
  Settings,
  Sparkles,
  UsersRound,
  X,
} from 'lucide-react';

import { cn } from '@/shared/lib/utils';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { nameInitials } from '@/entities/profile/model/displayName';

import { useLogout } from '@/features/auth/api/useLogout';

import { NewsDot, useUnseenNews } from '@/widgets/news-notice';

import {
  getTocGroups,
  isTocLinkActive,
  isTocLinkGroup,
} from '../model/tocLinks';

import type { TocEntry, TocIcon, TocLink } from '../model/tocLinks';
import type { LucideIcon } from 'lucide-react';

// PC 프로필 메뉴(ProfileDropdown)와 같은 그림을 쓴다 — 같은 곳은 같은 아이콘
const TOC_ICONS: Record<TocIcon, LucideIcon> = {
  library: BookOpen,
  quotes: Quote,
  recap: CalendarDays,
  badges: Award,
  taste: Sparkles,
  settings: Settings,
  lounge: UsersRound,
  allBooks: LibraryBig,
  stories: BookText,
  sentence: Carrot,
  typing: Keyboard,
  about: Info,
  updates: Megaphone,
  contact: Mail,
};

/**
 * "목차" 메뉴 — 상단 바 오른쪽 끝 ☰ 를 누르면 오른쪽에서 열리는 시트.
 *
 * 처음엔 폰 전용이었다(데스크톱 주 메뉴가 768px 아래에서 숨어서, 2026-11-23 HJ).
 * 2026-11-26 부터 PC 에도 보인다 — 메뉴 칸을 네 개로 줄이면서 하루 한 번(오늘의 문장·필사)과
 * 소개·공지·문의를 PC·폰 모두 여기서 닿게 했다(기기를 바꿔도 같은 자리).
 * PC 에선 내 이름·내 서재 묶음·로그아웃은 숨긴다 — 프로필 메뉴(ProfileDropdown)가 같은 일을 한다.
 *
 * 왜 @repo/ui 의 DialogContent 가 아니라 Radix 원본인가:
 * DialogContent 는 "가운데 뜨는 모달" 모양(가운데 정렬·확대 애니메이션)이 박혀 있다.
 * className 으로 덮으면 twMerge 가 모르는 애니메이션 클래스(zoom-in-95)가 남아
 * 옆에서 밀려 들어오는 시트와 섞인다. 접근성(포커스 가두기·Esc·스크롤 잠금·aria-modal)은
 * Radix 원본이 그대로 주므로, 모양만 여기서 새로 입힌다.
 */
type TocUser = {
  photoUrl: string | null;
  displayName: string;
  username: string | null;
};

type TocMenuProps = {
  /** null 이면 비로그인 방문자 */
  user: TocUser | null;
  /**
   * 상단 메뉴·하단 탭이 없는 단독 페이지(StandaloneShell)에서 true.
   * 하단 탭이 없어 폰에서도 메뉴 네 칸을 보여 준다(2026-11-27 HJ A안. PC 는 2026-12-01 부터 어디서나 보임).
   * 내 공간·로그아웃은 PC 에선 머리글 프로필 동그라미가 맡는다(2026-11-29 HJ, 보통 페이지와 같게).
   */
  standalone?: boolean;
  /** 비로그인 폰 목차 맨 위 "로그인" 버튼이 갈 곳 — 단독 페이지는 로그인 뒤 돌아오게 next 를 붙여 넘긴다 */
  loginHref?: string;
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

export const TocMenu = ({
  user,
  standalone = false,
  loginHref = '/login',
}: TocMenuProps) => {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { logout } = useLogout();
  const isLoggedIn = !!user;
  const username = user?.username ?? null;

  // 페이지가 바뀌면 닫는다 — 뒤로 가기처럼 메뉴 링크를 거치지 않은 이동도 포함.
  // useEffect 로 닫으면 새 페이지가 한 번 "열린 채로" 그려진 뒤 닫힌다.
  // 렌더 중에 이전 값과 비교해 바로 고치면 그 깜빡임이 없다(React 공식 문서의
  // "props 가 바뀔 때 state 조정하기" 패턴).
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

  // 새 소식(2026-11-27 HJ A안) — 공지는 ☰ 안에만 있으니 ☰ 에 점을 찍는다.
  // 책 이야기는 메뉴 칸(PC 상단·폰 하단 탭)에 점이 찍히고, 하단 탭이 없는 비로그인 폰만 ☰ 안에 있다.
  const { updates: unseenUpdates, stories: unseenStories } = useUnseenNews();
  const showTriggerDot =
    unseenUpdates > 0 || (!isLoggedIn && unseenStories > 0);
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
  // 메뉴 네 칸 묶음: PC 는 어느 페이지든 보인다 — ☰ 내용이 페이지마다 바뀌지 않게(2026-12-01 HJ B안).
  // 폰은 로그인한 보통 화면에서만 숨긴다 — 하단 탭이 같은 네 칸이다(단독 페이지·비로그인엔 탭이 없다).
  // (프로필 묶음·로그아웃은 어느 페이지든 PC 에서 숨긴다 — 머리글 동그라미가 같은 일을 한다)
  const mainVisibility = isLoggedIn && !standalone ? 'hidden md:block' : '';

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
            onClick={() => setOpen(false)}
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
            onClick={() => setOpen(false)}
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
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type='button'
          aria-label='메뉴 열기'
          className='relative flex size-9 items-center justify-center rounded-full text-text-subtle transition-colors hover:bg-sunken hover:text-text-strong'
        >
          <Menu aria-hidden='true' className='size-5' />
          {showTriggerDot && <NewsDot className='right-1 top-1' />}
        </button>
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className='fixed inset-0 z-50 bg-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0' />
        <DialogPrimitive.Content
          // 설명 문단이 없는 시트 — 없다고 명시해야 Radix 가 콘솔 경고를 내지 않는다
          aria-describedby={undefined}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex w-[min(20rem,85vw)] flex-col border-l border-line bg-card',
            // 아이폰 홈 바·노치에 가리지 않게
            'pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]',
            'duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right motion-reduce:animate-none'
          )}
        >
          {/* 상단 바와 같은 높이(h-16)로 맞춰 열려도 머리 줄이 흔들리지 않게 */}
          <div className='flex h-16 shrink-0 items-center justify-between px-6'>
            <DialogPrimitive.Title className='text-lg font-bold text-text-strong'>
              목차
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label='메뉴 닫기'
              className='-mr-2 flex size-9 items-center justify-center rounded-full text-text-subtle transition-colors hover:bg-sunken hover:text-text-strong'
            >
              <X aria-hidden='true' className='size-5' />
            </DialogPrimitive.Close>
          </div>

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
                    onClick={() => setOpen(false)}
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
                  <LogIn
                    aria-hidden='true'
                    className='size-4 text-text-subtle'
                  />
                </span>
                <span className='min-w-0 flex-1 truncate text-sm text-text-strong'>
                  내 서재 만들기
                </span>
                <IntentPrefetchLink
                  href={loginHref}
                  onClick={() => setOpen(false)}
                  className='shrink-0 rounded-lg bg-primary px-3 py-1.5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90'
                >
                  로그인
                </IntentPrefetchLink>
              </div>
            )}
            {/*
              오늘의 문장·필사 — 내 서재(이름 줄)와 같은 1뎁스(2026-11-30 HJ B안).
              "하루 한 번" 이름표는 뺐다: 이름표가 있으면 두 줄이 서재와 다른 층으로 읽힌다.
              로그인하면 이름 줄 바로 아래(폰), 비로그인은 둘러볼 곳 다음.
            */}
            {user && (
              <ul aria-label='하루 한 번'>
                {daily.map((entry) => renderEntry(entry, 'main'))}
              </ul>
            )}
            {/*
              메뉴 네 칸 — PC 는 늘(머리글과 겹쳐도 ☰ 를 어디서나 같게), 폰은 하단 탭이 없는 곳만.
              로그인: 폰은 하루 한 번 아래 선 긋고, PC 는 프로필 묶음이 숨어 있어 맨 위로 올린다(md:-order-1).
            */}
            {main.length > 0 && (
              <ul
                className={cn(
                  user
                    ? 'border-t border-line pt-4 md:-order-1 md:border-b md:border-t-0 md:pb-4 md:pt-0'
                    : 'border-b border-line pb-4',
                  mainVisibility
                )}
              >
                {main.map((link) => renderLink(link, 'main'))}
              </ul>
            )}
            {!user && (
              <ul aria-label='하루 한 번'>
                {daily.map((entry) => renderEntry(entry, 'main'))}
              </ul>
            )}
            <ul className='border-t border-line pt-4'>
              {sub.map((link) => renderLink(link, 'sub'))}
            </ul>
            {user && (
              <button
                type='button'
                onClick={() => {
                  setOpen(false);
                  logout();
                }}
                className='mt-auto flex h-10 items-center gap-2 rounded-md px-3 text-sm text-destructive transition-colors hover:bg-sunken md:hidden'
              >
                <LogOut aria-hidden='true' className='size-4' />
                로그아웃
              </button>
            )}
          </nav>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
