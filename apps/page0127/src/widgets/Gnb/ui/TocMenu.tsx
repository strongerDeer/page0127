'use client';
import { lazy, Suspense, useState } from 'react';

import { usePathname } from 'next/navigation';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Menu, X } from 'lucide-react';

import { cn } from '@/shared/lib/utils';

import { NewsDot, useUnseenNews } from '@/widgets/news-notice';

// 닫힌 메뉴에서는 링크와 아이콘, 로그아웃 훅을 준비하지 않는다.
// 포커스 관리와 닫기 버튼은 링크를 불러오는 중에도 바로 동작한다.
const TocLinks = lazy(() =>
  import('./TocLinks').then((m) => ({ default: m.TocLinks }))
);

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

export type TocMenuProps = {
  /** null 이면 비로그인 방문자 */
  user: TocUser | null;
  /** 비로그인 폰 목차 맨 위 "로그인" 버튼이 갈 곳 — 단독 페이지는 로그인 뒤 돌아오게 next 를 붙여 넘긴다 */
  loginHref?: string;
};

export const TocMenu = ({ user, loginHref = '/login' }: TocMenuProps) => {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isLoggedIn = !!user;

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

          <Suspense
            fallback={
              <p role='status' className='px-6 text-sm text-text-subtle'>
                메뉴 불러오는 중…
              </p>
            }
          >
            <TocLinks
              user={user}
              loginHref={loginHref}
              onClose={() => setOpen(false)}
            />
          </Suspense>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
