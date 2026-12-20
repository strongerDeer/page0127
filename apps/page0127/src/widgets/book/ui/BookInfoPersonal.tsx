'use client';

import { lazy, Suspense } from 'react';

import { Button } from '@repo/ui';

import { bookLoginHref } from '@/shared/lib/auth/loginContext';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { useCurrentUserContext } from '@/entities/user';

import { GuestActions } from './GuestActions';
import { ReaderProfiles } from './ReaderProfiles';

import type { LibraryActionBook } from './AddToLibraryButton';
import type { ReactNode } from 'react';

// 세 영역은 로그인 확인 후 같은 모듈을 공유한다. 손님은 편집기와 회원용 쿼리를 받지 않는다.
const MemberActions = lazy(() =>
  import('./BookInfoMember').then((m) => ({ default: m.MemberActions }))
);
const MemberReaders = lazy(() =>
  import('./BookInfoMember').then((m) => ({ default: m.MemberReaders }))
);
const MemberMemo = lazy(() =>
  import('./BookInfoMember').then((m) => ({ default: m.MemberMemo }))
);

/**
 * 담기 버튼 — 로그인 확인·내 상태를 받기 전에도 화면이 밀리지 않게 한다.
 * - 확인 중(undefined): 손님 버튼을 먼저 그린다(data-guest-only — 로그인 쿠키가 있으면 첫 페인트부터
 *   숨김). 쿠키가 있는 사람에게는 같은 크기의 스켈레톤(깜빡이는 자리)을 보인다 — 빈칸으로 두지 않는다(HJ). #754 와 같은 방식(2026-12-07)
 * - 로그인 확인됐지만 내 상태 대기 중: 스켈레톤
 */
export const BookInfoActions = ({
  book,
  recordAction,
  membershipOnly = false,
}: {
  book: LibraryActionBook;
  recordAction?: ReactNode;
  membershipOnly?: boolean;
}) => {
  const { currentUser } = useCurrentUserContext();
  if (!currentUser) {
    return (
      <>
        <div data-guest-only>
          <GuestActions book={book} recordAction={recordAction} />
        </div>
        {/* 손님에겐 숨기고(기본 hidden), 로그인 쿠키가 있을 때만 자리를 잡는다 */}
        <div
          aria-hidden='true'
          className="hidden h-10 w-64 max-w-full animate-pulse rounded-lg bg-muted [html[data-auth='1']_&]:block"
        />
      </>
    );
  }

  return (
    <Suspense
      fallback={
        <div
          aria-hidden='true'
          className='h-10 w-64 max-w-full animate-pulse rounded-lg bg-muted'
        />
      }
    >
      <MemberActions
        book={book}
        recordAction={recordAction}
        membershipOnly={membershipOnly}
      />
    </Suspense>
  );
};

/**
 * 이 책을 읽은 리더 — 서버(캐시)는 "몇 명"만 알고, 로그인하면 이어진 리더 얼굴을 더한다.
 * 전체 수는 최근 기록 60행 기준이라 이어진 사람 수보다 작게 나올 수 있다 → 큰 쪽.
 */
export const BookInfoReaders = ({
  isbn,
  publicTotal,
}: {
  isbn: string;
  publicTotal: number;
}) => {
  const { currentUser } = useCurrentUserContext();
  const summary = (
    <ReaderProfiles items={[]} total={publicTotal} isLoggedIn={false} />
  );
  if (!currentUser) return summary;
  return (
    <Suspense fallback={summary}>
      <MemberReaders isbn={isbn} publicTotal={publicTotal} />
    </Suspense>
  );
};
/** 나의 기록 — 로그인 + 서재에 있을 때만 */
export const BookInfoMyMemo = ({ isbn }: { isbn: string }) => {
  const { currentUser } = useCurrentUserContext();
  return currentUser ? (
    <Suspense fallback={null}>
      <MemberMemo isbn={isbn} />
    </Suspense>
  ) : null;
};
/** 비로그인 방문자 — 여기서 서비스를 처음 만난다 (확인 중에도 손님 모양으로 먼저 그린다, 2026-12-07 CLS) */
export const BookInfoGuestCta = ({ id }: { id: string }) => {
  const { currentUser } = useCurrentUserContext();
  if (currentUser) return null;

  return (
    <div
      data-guest-only
      className='flex flex-col items-center gap-3 rounded-2xl bg-sunken px-6 py-8 text-center'
    >
      <p className='font-medium text-text-strong'>
        이 책도 내 책장에 꽂아둘까요?
      </p>
      <p className='text-sm text-text-subtle'>
        읽은 책을 기록하면, 몰랐던 취향이 보이기 시작해요.
      </p>
      <Button asChild className='mt-1'>
        <IntentPrefetchLink href={bookLoginHref(`/books/info/${id}`)}>
          내 책장 만들기
        </IntentPrefetchLink>
      </Button>
    </div>
  );
};
