'use client';

import dynamic from 'next/dynamic';

import { Button } from '@repo/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { useCurrentUserContext } from '@/entities/user';

import { bookInfoMeKey } from '../model/bookInfoMe';
import { AddToLibraryButton } from './AddToLibraryButton';
import { BookInfoEditButton } from './BookInfoEditButton';
import { ReaderProfiles } from './ReaderProfiles';

import type { BookInfoMe } from '../model/bookInfoMe';
import type { LibraryActionBook } from './AddToLibraryButton';
import type { ComponentProps, ReactNode } from 'react';

const MyBookMemo = dynamic(() =>
  import('./MyBookMemo').then((m) => m.MyBookMemo)
);

/**
 * 책 정보 페이지의 "나만의 부분" — 브라우저에서 채우는 섬(island)들.
 *
 * 페이지 본문(책·별점·완독 수·소개)은 CDN 에 캐시되고 누가 보든 같다.
 * 사람마다 다른 것만 여기서 /api/books/info/[isbn]/me 한 번으로 받아 그린다.
 * 네 섬이 같은 쿼리 키를 써서 요청은 한 번만 나간다(React Query 중복 제거).
 *
 * 로그인 여부는 CurrentUserProvider(/api/auth/me)가 이미 알고 있다.
 * - undefined 또는 null이면 손님 화면만 그린다. 회원으로 확인되면 쿼리를 구독한다.
 */
const useBookInfoMe = (isbn: string, membershipOnly = false) => {
  const { currentUser } = useCurrentUserContext();
  const queryClient = useQueryClient();
  const fullKey = bookInfoMeKey(isbn, currentUser?.id ?? null);
  const query = useQuery({
    queryKey: membershipOnly ? [...fullKey, 'membership'] : fullKey,
    queryFn: async () => {
      const { apiClient } = await import('@/shared/api/client');
      const { data } = await apiClient.get<BookInfoMe | null>(
        `/books/info/${encodeURIComponent(isbn)}/me`,
        membershipOnly ? { params: { fields: 'membership' } } : undefined
      );
      // 백그라운드 재조회 때 메모 조회만 실패해도 편집창과 입력 내용이 사라지지 않게 한다.
      if (
        !membershipOnly &&
        data?.isInLibrary &&
        !data.record &&
        queryClient.getQueryData<BookInfoMe>(fullKey)?.record
      ) {
        throw new Error('내 기록을 다시 불러오지 못했어요.');
      }
      return data;
    },
    enabled: !!currentUser,
    staleTime: 1000 * 30,
  });
  return { currentUser, ...query };
};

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
          <AddToLibraryButton
            book={book}
            recordAction={recordAction}
            isLoggedIn={false}
          />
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
    <MemberActions
      book={book}
      recordAction={recordAction}
      membershipOnly={membershipOnly}
    />
  );
};

const MemberActions = ({
  book,
  recordAction,
  membershipOnly,
}: ComponentProps<typeof BookInfoActions>) => {
  const queryClient = useQueryClient();
  const { currentUser, data, isPending, isError, refetch, isFetching } =
    useBookInfoMe(book.isbn, membershipOnly);
  if (isPending || (data?.isInLibrary && !data.record && isFetching)) {
    return (
      <div
        aria-hidden='true'
        className='h-10 w-64 max-w-full animate-pulse rounded-lg bg-muted'
      />
    );
  }

  if ((isError && !data) || (data?.isInLibrary && !data.record)) {
    return (
      <Button
        variant='outline'
        disabled={isFetching}
        onClick={() => void refetch()}
      >
        서재 상태 다시 확인
      </Button>
    );
  }

  if (data?.record && currentUser) {
    return (
      <BookInfoEditButton
        isbn={book.isbn}
        viewerId={currentUser.id}
        record={data.record}
      />
    );
  }

  const queryKey = bookInfoMeKey(book.isbn, currentUser?.id ?? null);
  return (
    <AddToLibraryButton
      book={book}
      recordAction={recordAction}
      isLoggedIn={!!currentUser}
      onAdded={() => {
        queryClient.setQueriesData<BookInfoMe | null>(
          { queryKey },
          (current) => (current ? { ...current, isInLibrary: true } : current)
        );
        void queryClient.invalidateQueries({ queryKey });
      }}
    />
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
  if (!currentUser)
    return <ReaderProfiles items={[]} total={publicTotal} isLoggedIn={false} />;
  return <MemberReaders isbn={isbn} publicTotal={publicTotal} />;
};
const MemberReaders = ({
  isbn,
  publicTotal,
}: ComponentProps<typeof BookInfoReaders>) => {
  const { data } = useBookInfoMe(isbn);
  const connected = data?.readers;

  return (
    <ReaderProfiles
      items={connected?.items ?? []}
      total={Math.max(publicTotal, connected?.total ?? 0)}
      isLoggedIn
    />
  );
};

/** 나의 기록 — 로그인 + 서재에 있을 때만 */
export const BookInfoMyMemo = ({ isbn }: { isbn: string }) => {
  const { currentUser } = useCurrentUserContext();
  return currentUser ? <MemberMemo isbn={isbn} /> : null;
};
const MemberMemo = ({ isbn }: { isbn: string }) => {
  const { data, currentUser } = useBookInfoMe(isbn);
  if (!data?.myBook || !currentUser) return null;
  return (
    <MyBookMemo
      myBook={data.myBook}
      editAction={
        data.record && (
          <BookInfoEditButton
            isbn={isbn}
            viewerId={currentUser.id}
            record={data.record}
            inMemo
          />
        )
      }
    />
  );
};

/** 비로그인 방문자 — 여기서 서비스를 처음 만난다 (확인 중에도 손님 모양으로 먼저 그린다, 2026-12-07 CLS) */
export const BookInfoGuestCta = () => {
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
        <IntentPrefetchLink href='/login'>내 책장 만들기</IntentPrefetchLink>
      </Button>
    </div>
  );
};
