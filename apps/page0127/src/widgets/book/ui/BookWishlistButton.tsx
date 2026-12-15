'use client';

import { useState, useTransition } from 'react';

import { useRouter } from 'next/navigation';

import { Button } from '@repo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Bookmark, Check } from 'lucide-react';

import { bookInfoMeKey } from '../model/bookInfoMe';
import { useWishlistMutation } from './AddToLibraryButton';
import { useGuestWish } from './GuestActions';

import type { LibraryActionBook } from './AddToLibraryButton';

type BookWishlistButtonProps = {
  book: LibraryActionBook;
  viewerId: string | null;
  isWishlisted: boolean;
  isRecorded: boolean;
  isUnavailable: boolean;
};

// 손님은 로컬에 보관하고 로그인으로 이동한다. 목록의 각 책마다 회원용
// mutation과 라우터 갱신 상태까지 만들 필요가 없다.
export const BookWishlistButton = (props: BookWishlistButtonProps) =>
  props.viewerId ? (
    <MemberWishlistButton {...props} />
  ) : (
    <GuestWishlistButton book={props.book} />
  );

const GuestWishlistButton = ({
  book,
}: Pick<BookWishlistButtonProps, 'book'>) => {
  const guestWish = useGuestWish(book);
  return <WishlistButton title={book.title} onClick={guestWish} />;
};

const MemberWishlistButton = ({
  book,
  viewerId,
  isWishlisted,
  isRecorded,
  isUnavailable,
}: BookWishlistButtonProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(isWishlisted);
  const [isRefreshing, startRefresh] = useTransition();
  const { mutate, isPending } = useWishlistMutation(book, (isSaved) => {
    setSaved(isSaved);
    void queryClient.invalidateQueries({
      queryKey: bookInfoMeKey(book.isbn, viewerId),
    });
    startRefresh(() => router.refresh());
  });

  return (
    <WishlistButton
      title={book.title}
      saved={saved}
      isRecordedOnly={isRecorded && !saved}
      isUnavailable={isUnavailable}
      busy={isPending || isRefreshing}
      onClick={() => mutate(saved ? 'remove' : 'add')}
    />
  );
};

const WishlistButton = ({
  title,
  saved = false,
  isRecordedOnly = false,
  isUnavailable = false,
  busy = false,
  onClick,
}: {
  title: string;
  saved?: boolean;
  isRecordedOnly?: boolean;
  isUnavailable?: boolean;
  busy?: boolean;
  onClick: () => void;
}) => {
  const label = isUnavailable
    ? '서재 상태를 확인하지 못했어요'
    : isRecordedOnly
      ? '이미 서재에 있음'
      : '읽고 싶어요';

  return (
    <Button
      type='button'
      variant='ghost'
      size='icon-md'
      className='relative z-30 h-8 w-8 rounded-full border border-line bg-card'
      onClick={onClick}
      disabled={busy || isRecordedOnly || isUnavailable}
      aria-label={`${title}, ${label}`}
      aria-pressed={isRecordedOnly || isUnavailable ? undefined : saved}
      title={saved ? '읽고 싶어요에서 빼기' : label}
    >
      {isRecordedOnly ? (
        <Check aria-hidden className='size-5 text-text-subtle' />
      ) : (
        <Bookmark
          aria-hidden
          className={
            saved
              ? 'size-5 fill-primary text-primary'
              : 'size-5 text-text-subtle'
          }
        />
      )}
    </Button>
  );
};
