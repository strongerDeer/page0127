'use client';

import { useRouter } from 'next/navigation';

import { Button } from '@repo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Bookmark, Check } from 'lucide-react';

import { bookInfoMeKey } from '../model/bookInfoMe';
import { useAddToWishlist, useGuestWish } from './AddToLibraryButton';

import type { LibraryActionBook } from './AddToLibraryButton';

type BookWishlistButtonProps = {
  book: LibraryActionBook;
  viewerId: string | null;
  isWishlisted: boolean;
  isRecorded: boolean;
  isUnavailable: boolean;
};

export const BookWishlistButton = ({
  book,
  viewerId,
  isWishlisted,
  isRecorded,
  isUnavailable,
}: BookWishlistButtonProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const guestWish = useGuestWish(book);
  const { mutate, isPending, isSuccess } = useAddToWishlist(book, () => {
    void queryClient.invalidateQueries({
      queryKey: bookInfoMeKey(book.isbn, viewerId),
    });
    router.refresh();
  });

  const saved = isWishlisted || isSuccess;
  const label = saved
    ? '읽고 싶어요에 담았어요'
    : isRecorded
      ? '이미 서재에 있음'
      : isUnavailable
        ? '서재 상태를 확인하지 못했어요'
        : isPending
          ? '읽고 싶어요에 담는 중'
          : '읽고 싶어요';

  return (
    <Button
      type='button'
      variant='ghost'
      size='icon-md'
      className='relative z-30 h-8 w-8 rounded-full border border-line bg-card'
      onClick={viewerId ? () => mutate() : guestWish}
      disabled={isPending || saved || isRecorded || isUnavailable}
      aria-label={`${book.title}, ${label}`}
      title={label}
    >
      {isRecorded && !saved ? (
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
