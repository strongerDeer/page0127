'use client';

import dynamic from 'next/dynamic';

import { Button } from '@repo/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useCurrentUserContext } from '@/entities/user';

import { bookInfoMeKey } from '../model/bookInfoMe';
import { AddToLibraryButton } from './AddToLibraryButton';
import { BookInfoEditButton } from './BookInfoEditButton';
import { ReaderProfiles } from './ReaderProfiles';

import type { BookInfoMe } from '../model/bookInfoMe';
import type { BookInfoActions, BookInfoReaders } from './BookInfoPersonal';
import type { ComponentProps } from 'react';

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

export const MemberActions = ({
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

export const MemberReaders = ({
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

export const MemberMemo = ({ isbn }: { isbn: string }) => {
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
